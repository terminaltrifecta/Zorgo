"""Build and persist ingredient-space vectors for components and items.

This module treats:
- each component as a weighted linear combination of ingredients
  (weight = grams_per_serving from component_ingredients), and
- each item as a weighted linear combination of components, projected into the
  same ingredient basis
  (weight = servings_per_item * grams_per_serving).

Vectors are uploaded to Supabase Storage as sparse JSON so components and items
share the same ingredient-basis vector space.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any


DEFAULT_PAGE_SIZE = 1000
DEFAULT_STORAGE_PREFIX = "food_recommendation/v1"


class SupabaseRequestError(RuntimeError):
    """Raised when a Supabase REST request fails."""


@dataclass(frozen=True)
class ComponentIngredientRow:
    component_id: int
    ingredient_id: int
    grams_per_serving: float


@dataclass(frozen=True)
class ItemComponentRow:
    item_id: int
    component_id: int
    servings_per_item: float


def _load_dotenv_file(path: Path, override: bool = False) -> bool:
    if not path.exists() or not path.is_file():
        return False

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :].strip()
        if "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if not key:
            continue

        if (
            len(value) >= 2
            and value[0] == value[-1]
            and value[0] in {"'", '"'}
        ):
            value = value[1:-1]

        if override or key not in os.environ:
            os.environ[key] = value

    return True


def _load_local_dotenv() -> None:
    """Load a nearby .env so scripts work when run directly from IDE/CLI."""
    searched: set[Path] = set()
    cwd = Path.cwd().resolve()

    cwd_env = cwd / ".env"
    if cwd_env not in searched:
        _load_dotenv_file(cwd_env)
        searched.add(cwd_env)

    this_file = Path(__file__).resolve()
    for parent in this_file.parents:
        env_path = parent / ".env"
        if env_path in searched:
            continue
        if _load_dotenv_file(env_path):
            break
        searched.add(env_path)


def _required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise ValueError(f"Missing required environment variable: {name}")
    return value


def _supabase_config() -> tuple[str, str]:
    _load_local_dotenv()
    url = _required_env("SUPABASE_URL").rstrip("/")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip() or os.getenv(
        "SUPABASE_ANON_KEY", ""
    ).strip()
    if not key:
        raise ValueError(
            "Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY as fallback)."
        )
    return url, key


def _request_json(
    method: str,
    url: str,
    api_key: str,
    body: bytes | None = None,
    extra_headers: dict[str, str] | None = None,
) -> Any:
    headers = {
        "apikey": api_key,
        "Authorization": f"Bearer {api_key}",
    }
    if extra_headers:
        headers.update(extra_headers)
    request = urllib.request.Request(url, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request) as response:
            payload = response.read()
    except urllib.error.HTTPError as exc:
        error_body = exc.read().decode("utf-8", errors="replace")
        raise SupabaseRequestError(
            f"{method} {url} failed with {exc.code}: {error_body}"
        ) from exc
    except urllib.error.URLError as exc:
        raise SupabaseRequestError(f"{method} {url} failed: {exc.reason}") from exc

    if not payload:
        return None
    return json.loads(payload.decode("utf-8"))


def _fetch_table_rows(
    table: str,
    select: str,
    order: str,
    page_size: int = DEFAULT_PAGE_SIZE,
) -> list[dict[str, Any]]:
    url, api_key = _supabase_config()
    rows: list[dict[str, Any]] = []
    offset = 0

    while True:
        query = urllib.parse.urlencode(
            {
                "select": select,
                "order": order,
                "limit": page_size,
                "offset": offset,
            }
        )
        endpoint = f"{url}/rest/v1/{table}?{query}"
        page = _request_json("GET", endpoint, api_key)
        if not isinstance(page, list):
            raise SupabaseRequestError(
                f"Expected list response from {table}, got {type(page)!r}"
            )
        rows.extend(page)
        if len(page) < page_size:
            break
        offset += page_size

    return rows


def fetch_component_ingredient_rows() -> list[ComponentIngredientRow]:
    raw_rows = _fetch_table_rows(
        table="component_ingredients",
        select="component_id,ingredient_id,grams_per_serving",
        order="component_id.asc,ingredient_id.asc",
    )
    return [
        ComponentIngredientRow(
            component_id=int(row["component_id"]),
            ingredient_id=int(row["ingredient_id"]),
            grams_per_serving=float(row["grams_per_serving"]),
        )
        for row in raw_rows
    ]


def fetch_item_component_rows() -> list[ItemComponentRow]:
    raw_rows = _fetch_table_rows(
        table="item_components",
        select="item_id,component_id,servings_per_item",
        order="item_id.asc,component_id.asc",
    )
    return [
        ItemComponentRow(
            item_id=int(row["item_id"]),
            component_id=int(row["component_id"]),
            servings_per_item=float(row["servings_per_item"]),
        )
        for row in raw_rows
    ]


def build_component_vectors(
    component_rows: list[ComponentIngredientRow],
) -> dict[int, dict[int, float]]:
    vectors: dict[int, dict[int, float]] = defaultdict(dict)
    for row in component_rows:
        vectors[row.component_id][row.ingredient_id] = row.grams_per_serving
    return dict(vectors)


def build_item_vectors(
    component_vectors: dict[int, dict[int, float]],
    item_rows: list[ItemComponentRow],
) -> dict[int, dict[int, float]]:
    vectors: dict[int, dict[int, float]] = defaultdict(lambda: defaultdict(float))
    for row in item_rows:
        component_vector = component_vectors.get(row.component_id)
        if component_vector is None:
            continue
        for ingredient_id, grams_per_serving in component_vector.items():
            vectors[row.item_id][ingredient_id] += (
                row.servings_per_item * grams_per_serving
            )
    return {item_id: dict(ingredient_weights) for item_id, ingredient_weights in vectors.items()}


def build_ingredient_basis(component_rows: list[ComponentIngredientRow]) -> list[int]:
    return sorted({row.ingredient_id for row in component_rows})


def to_sparse_vectors(
    sparse_vectors: dict[int, dict[int, float]],
) -> dict[int, list[dict[str, float | int]]]:
    sparse_output: dict[int, list[dict[str, float | int]]] = {}
    for entity_id, sparse in sparse_vectors.items():
        coordinates: list[dict[str, float | int]] = []
        for ingredient_id in sorted(sparse.keys()):
            weight = float(sparse[ingredient_id])
            if weight == 0.0:
                continue
            coordinates.append(
                {
                    "ingredient_id": ingredient_id,
                    "weight": weight,
                }
            )
        sparse_output[entity_id] = coordinates
    return sparse_output


def _upload_json_to_storage(bucket: str, path: str, payload: dict[str, Any]) -> None:
    url, api_key = _supabase_config()
    bucket_q = urllib.parse.quote(bucket, safe="")
    path_q = urllib.parse.quote(path.lstrip("/"), safe="/")
    endpoint = f"{url}/storage/v1/object/{bucket_q}/{path_q}"
    body = json.dumps(payload, separators=(",", ":"), ensure_ascii=True).encode("utf-8")

    _request_json(
        method="POST",
        url=endpoint,
        api_key=api_key,
        body=body,
        extra_headers={
            "Content-Type": "application/json",
            "x-upsert": "true",
        },
    )


def generate_and_upload_item_component_vectors(
    bucket: str,
    storage_prefix: str = DEFAULT_STORAGE_PREFIX,
) -> dict[str, Any]:
    component_rows = fetch_component_ingredient_rows()
    item_rows = fetch_item_component_rows()

    ingredient_basis = build_ingredient_basis(component_rows)
    component_sparse = build_component_vectors(component_rows)
    item_sparse = build_item_vectors(component_sparse, item_rows)

    component_sparse_payload = to_sparse_vectors(component_sparse)
    item_sparse_payload = to_sparse_vectors(item_sparse)

    basis_payload = {
        "basis_type": "ingredient_id",
        "ingredient_ids": ingredient_basis,
        "dimension": len(ingredient_basis),
    }
    components_payload = {
        "basis_type": "ingredient_id",
        "ingredient_ids": ingredient_basis,
        "vector_format": "sparse",
        "coordinate_schema": {
            "fields": ["ingredient_id", "weight"],
            "weight_definition": "grams_per_serving",
        },
        "vectors_by_component_id": component_sparse_payload,
        "count": len(component_sparse_payload),
    }
    items_payload = {
        "basis_type": "ingredient_id",
        "ingredient_ids": ingredient_basis,
        "vector_format": "sparse",
        "coordinate_schema": {
            "fields": ["ingredient_id", "weight"],
            "weight_definition": "sum(servings_per_item * grams_per_serving)",
        },
        "vectors_by_item_id": item_sparse_payload,
        "count": len(item_sparse_payload),
    }

    prefix = storage_prefix.strip("/") or DEFAULT_STORAGE_PREFIX
    _upload_json_to_storage(bucket, f"{prefix}/ingredient_basis.json", basis_payload)
    _upload_json_to_storage(bucket, f"{prefix}/component_vectors.json", components_payload)
    _upload_json_to_storage(bucket, f"{prefix}/item_vectors.json", items_payload)

    return {
        "bucket": bucket,
        "storage_prefix": prefix,
        "basis_dimension": len(ingredient_basis),
        "component_count": len(component_sparse_payload),
        "item_count": len(item_sparse_payload),
    }


if __name__ == "__main__":
    _load_local_dotenv()
    target_bucket = os.getenv("SUPABASE_VECTOR_BUCKET", "").strip()
    if not target_bucket:
        raise ValueError("Set SUPABASE_VECTOR_BUCKET to the destination storage bucket.")
    summary = generate_and_upload_item_component_vectors(bucket=target_bucket)
    print(json.dumps(summary, indent=2))
