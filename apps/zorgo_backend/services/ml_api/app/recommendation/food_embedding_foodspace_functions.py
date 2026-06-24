"""Project components and items into FNDDS ingredient space.

This module walks the current menu composition chain:

- `component_ingredients.ingredient_id -> ingredients.id`
- `ingredients.zorgo_ingredient_id -> zorgo_ingredients.id`
- `zorgo_ingredients.fndds_ingredient_code -> FNDDS basis coordinate`

Vector weights are:

- component vector weight: `grams_per_serving`
- item vector weight: `sum(servings_per_item * component grams_per_serving)`

Public helpers return sparse vectors keyed by `fndds_food_code`.
"""

from __future__ import annotations

import sys
import urllib.parse
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

try:
    from .fndds_database_creation.create_fndds_table import _request_json, _supabase_config
except ImportError:
    repo_root = Path(__file__).resolve().parents[4]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.fndds_database_creation.create_fndds_table import (
        _request_json,
        _supabase_config,
    )


DEFAULT_PAGE_SIZE = 1000
COMPONENT_INGREDIENTS_TABLE = "component_ingredients"
ITEM_COMPONENTS_TABLE = "item_components"
INGREDIENTS_TABLE = "ingredients"
ZORGO_INGREDIENTS_TABLE = "zorgo_ingredients"
FNDDS_LINK_COLUMN = "fndds_ingredient_code"

SparseFnddsVector = dict[int, float]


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


@dataclass(frozen=True)
class IngredientRow:
    id: int
    zorgo_ingredient_id: int | None


@dataclass(frozen=True)
class ZorgoIngredientRow:
    id: int
    fndds_ingredient_code: int | None


@dataclass(frozen=True)
class FoodSpaceProjectionData:
    component_ingredient_rows: list[ComponentIngredientRow]
    item_component_rows: list[ItemComponentRow]
    ingredient_to_zorgo: dict[int, int]
    zorgo_to_fndds: dict[int, int]
    ingredient_to_fndds: dict[int, int]


def _table_url(path: str) -> str:
    supabase_url, _ = _supabase_config()
    return f"{supabase_url}/rest/v1/{path.lstrip('/')}"


def _fetch_table_rows(
    *,
    table: str,
    select: str,
    order: str,
    page_size: int = DEFAULT_PAGE_SIZE,
    filters: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    _, api_key = _supabase_config()
    rows: list[dict[str, Any]] = []
    offset = 0

    while True:
        query_params: dict[str, Any] = {
            "select": select,
            "order": order,
            "limit": page_size,
            "offset": offset,
        }
        if filters:
            query_params.update(filters)

        query = urllib.parse.urlencode(query_params)
        status, payload = _request_json(
            "GET",
            _table_url(f"{table}?{query}"),
            api_key,
        )
        if status != 200:
            raise RuntimeError(f"Expected 200 from `{table}`, got {status}.")
        if not isinstance(payload, list):
            raise RuntimeError(f"Expected a list response from `{table}`, got {type(payload)!r}.")

        rows.extend(payload)
        if len(payload) < page_size:
            break
        offset += page_size

    return rows


def _coerce_int(value: Any) -> int | None:
    if value is None:
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _coerce_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def fetch_component_ingredient_rows() -> list[ComponentIngredientRow]:
    raw_rows = _fetch_table_rows(
        table=COMPONENT_INGREDIENTS_TABLE,
        select="component_id,ingredient_id,grams_per_serving",
        order="component_id.asc,ingredient_id.asc",
    )
    rows: list[ComponentIngredientRow] = []
    for raw_row in raw_rows:
        component_id = _coerce_int(raw_row.get("component_id"))
        ingredient_id = _coerce_int(raw_row.get("ingredient_id"))
        grams_per_serving = _coerce_float(raw_row.get("grams_per_serving"))
        if component_id is None or ingredient_id is None or grams_per_serving is None:
            continue
        rows.append(
            ComponentIngredientRow(
                component_id=component_id,
                ingredient_id=ingredient_id,
                grams_per_serving=grams_per_serving,
            )
        )
    return rows


def fetch_item_component_rows() -> list[ItemComponentRow]:
    raw_rows = _fetch_table_rows(
        table=ITEM_COMPONENTS_TABLE,
        select="item_id,component_id,servings_per_item",
        order="item_id.asc,component_id.asc",
    )
    rows: list[ItemComponentRow] = []
    for raw_row in raw_rows:
        item_id = _coerce_int(raw_row.get("item_id"))
        component_id = _coerce_int(raw_row.get("component_id"))
        servings_per_item = _coerce_float(raw_row.get("servings_per_item"))
        if item_id is None or component_id is None or servings_per_item is None:
            continue
        rows.append(
            ItemComponentRow(
                item_id=item_id,
                component_id=component_id,
                servings_per_item=servings_per_item,
            )
        )
    return rows


def fetch_ingredient_rows() -> list[IngredientRow]:
    raw_rows = _fetch_table_rows(
        table=INGREDIENTS_TABLE,
        select="id,zorgo_ingredient_id",
        order="id.asc",
    )
    rows: list[IngredientRow] = []
    for raw_row in raw_rows:
        ingredient_id = _coerce_int(raw_row.get("id"))
        if ingredient_id is None:
            continue
        rows.append(
            IngredientRow(
                id=ingredient_id,
                zorgo_ingredient_id=_coerce_int(raw_row.get("zorgo_ingredient_id")),
            )
        )
    return rows


def fetch_zorgo_ingredient_rows() -> list[ZorgoIngredientRow]:
    raw_rows = _fetch_table_rows(
        table=ZORGO_INGREDIENTS_TABLE,
        select=f"id,{FNDDS_LINK_COLUMN}",
        order="id.asc",
    )
    rows: list[ZorgoIngredientRow] = []
    for raw_row in raw_rows:
        zorgo_ingredient_id = _coerce_int(raw_row.get("id"))
        if zorgo_ingredient_id is None:
            continue
        rows.append(
            ZorgoIngredientRow(
                id=zorgo_ingredient_id,
                fndds_ingredient_code=_coerce_int(raw_row.get(FNDDS_LINK_COLUMN)),
            )
        )
    return rows


def build_ingredient_to_zorgo_map(ingredient_rows: list[IngredientRow]) -> dict[int, int]:
    return {
        row.id: row.zorgo_ingredient_id
        for row in ingredient_rows
        if row.zorgo_ingredient_id is not None
    }


def build_zorgo_to_fndds_map(zorgo_rows: list[ZorgoIngredientRow]) -> dict[int, int]:
    return {
        row.id: row.fndds_ingredient_code
        for row in zorgo_rows
        if row.fndds_ingredient_code is not None
    }


def build_ingredient_to_fndds_map(
    ingredient_to_zorgo: dict[int, int],
    zorgo_to_fndds: dict[int, int],
) -> dict[int, int]:
    ingredient_to_fndds: dict[int, int] = {}
    for ingredient_id, zorgo_ingredient_id in ingredient_to_zorgo.items():
        fndds_code = zorgo_to_fndds.get(zorgo_ingredient_id)
        if fndds_code is None:
            continue
        ingredient_to_fndds[ingredient_id] = fndds_code
    return ingredient_to_fndds


def load_foodspace_projection_data() -> FoodSpaceProjectionData:
    ingredient_rows = fetch_ingredient_rows()
    zorgo_rows = fetch_zorgo_ingredient_rows()
    ingredient_to_zorgo = build_ingredient_to_zorgo_map(ingredient_rows)
    zorgo_to_fndds = build_zorgo_to_fndds_map(zorgo_rows)
    return FoodSpaceProjectionData(
        component_ingredient_rows=fetch_component_ingredient_rows(),
        item_component_rows=fetch_item_component_rows(),
        ingredient_to_zorgo=ingredient_to_zorgo,
        zorgo_to_fndds=zorgo_to_fndds,
        ingredient_to_fndds=build_ingredient_to_fndds_map(
            ingredient_to_zorgo,
            zorgo_to_fndds,
        ),
    )


def build_component_fndds_vectors(
    component_rows: list[ComponentIngredientRow],
    ingredient_to_fndds: dict[int, int],
    *,
    strict: bool = False,
) -> dict[int, SparseFnddsVector]:
    vectors: dict[int, defaultdict[int, float]] = defaultdict(lambda: defaultdict(float))

    for row in component_rows:
        fndds_code = ingredient_to_fndds.get(row.ingredient_id)
        if fndds_code is None:
            if strict:
                raise ValueError(
                    "Missing FNDDS mapping for "
                    f"component_ingredients row component_id={row.component_id}, "
                    f"ingredient_id={row.ingredient_id}."
                )
            continue
        vectors[row.component_id][fndds_code] += row.grams_per_serving

    return {
        component_id: {
            fndds_code: weight
            for fndds_code, weight in sorted(fndds_vector.items())
            if weight != 0.0
        }
        for component_id, fndds_vector in vectors.items()
    }


def build_item_fndds_vectors(
    component_vectors: dict[int, SparseFnddsVector],
    item_rows: list[ItemComponentRow],
    *,
    strict: bool = False,
) -> dict[int, SparseFnddsVector]:
    vectors: dict[int, defaultdict[int, float]] = defaultdict(lambda: defaultdict(float))

    for row in item_rows:
        component_vector = component_vectors.get(row.component_id)
        if component_vector is None:
            if strict:
                raise ValueError(
                    "Missing component vector for "
                    f"item_components row item_id={row.item_id}, "
                    f"component_id={row.component_id}."
                )
            continue
        for fndds_code, component_weight in component_vector.items():
            vectors[row.item_id][fndds_code] += row.servings_per_item * component_weight

    return {
        item_id: {
            fndds_code: weight
            for fndds_code, weight in sorted(fndds_vector.items())
            if weight != 0.0
        }
        for item_id, fndds_vector in vectors.items()
    }


def build_fndds_basis(vectors: dict[int, SparseFnddsVector]) -> list[int]:
    return sorted(
        {
            fndds_code
            for sparse_vector in vectors.values()
            for fndds_code in sparse_vector
        }
    )


def densify_fndds_vector(
    sparse_vector: SparseFnddsVector,
    basis: list[int],
) -> list[float]:
    return [float(sparse_vector.get(fndds_code, 0.0)) for fndds_code in basis]


def get_component_fndds_vector(
    component_id: int,
    *,
    data: FoodSpaceProjectionData | None = None,
    strict: bool = False,
) -> SparseFnddsVector:
    projection_data = data or load_foodspace_projection_data()
    component_rows = [
        row
        for row in projection_data.component_ingredient_rows
        if row.component_id == component_id
    ]
    component_vectors = build_component_fndds_vectors(
        component_rows,
        projection_data.ingredient_to_fndds,
        strict=strict,
    )
    return component_vectors.get(component_id, {})


def get_item_fndds_vector(
    item_id: int,
    *,
    data: FoodSpaceProjectionData | None = None,
    strict: bool = False,
) -> SparseFnddsVector:
    projection_data = data or load_foodspace_projection_data()
    item_rows = [
        row
        for row in projection_data.item_component_rows
        if row.item_id == item_id
    ]
    component_ids = {row.component_id for row in item_rows}
    component_rows = [
        row
        for row in projection_data.component_ingredient_rows
        if row.component_id in component_ids
    ]

    component_vectors = build_component_fndds_vectors(
        component_rows,
        projection_data.ingredient_to_fndds,
        strict=strict,
    )
    item_vectors = build_item_fndds_vectors(
        component_vectors,
        item_rows,
        strict=strict,
    )
    return item_vectors.get(item_id, {})
