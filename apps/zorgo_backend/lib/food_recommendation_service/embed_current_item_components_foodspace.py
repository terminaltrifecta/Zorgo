"""Populate items and components with FNDDS-space JSONB vectors."""

from __future__ import annotations

import argparse
import json
import sys
import urllib.parse
from pathlib import Path
from typing import Any

try:
    from .fndds_database_creation.create_fndds_table import (
        _request_json,
        _run_sql_via_pg_meta,
        _run_sql_via_rpc,
        _supabase_config,
    )
    from .food_embedding_foodspace_functions import (
        build_component_fndds_vectors,
        build_item_fndds_vectors,
        load_foodspace_projection_data,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[4]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.fndds_database_creation.create_fndds_table import (
        _request_json,
        _run_sql_via_pg_meta,
        _run_sql_via_rpc,
        _supabase_config,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.food_embedding_foodspace_functions import (
        build_component_fndds_vectors,
        build_item_fndds_vectors,
        load_foodspace_projection_data,
    )


ITEMS_TABLE = "items"
ITEM_ID_COLUMN = "item_id"
ITEM_VECTOR_COLUMN = "item_foodspace_vector"
COMPONENTS_TABLE = "components"
COMPONENT_ID_COLUMN = "id"
COMPONENT_VECTOR_COLUMN = "component_foodspace_vector"
PAGE_SIZE = 1000


def _table_url(path: str) -> str:
    supabase_url, _ = _supabase_config()
    return f"{supabase_url}/rest/v1/{path.lstrip('/')}"


def _column_exists(table_name: str, column_name: str) -> bool:
    _, api_key = _supabase_config()
    query = urllib.parse.urlencode({"select": column_name, "limit": 1})
    status, payload = _request_json(
        "GET",
        _table_url(f"{table_name}?{query}"),
        api_key,
        expected_statuses={400, 404},
    )
    if status in {400, 404}:
        message = ""
        if isinstance(payload, dict):
            message = str(payload.get("message", "")).lower()
        if column_name.lower() in message and "does not exist" in message:
            return False
        if table_name.lower() in message and "does not exist" in message:
            raise ValueError(f"Supabase table `{table_name}` does not exist.")
        return False
    return True


def _ensure_jsonb_column(table_name: str, column_name: str) -> str:
    if _column_exists(table_name, column_name):
        return "existing"

    statements = [
        (
            f"alter table public.{table_name} "
            f"add column if not exists {column_name} jsonb not null default '{{}}'::jsonb"
        ),
    ]

    for statement in statements:
        if _run_sql_via_rpc(statement):
            continue
        if _run_sql_via_pg_meta(statement):
            continue
        raise RuntimeError(
            f"Unable to add `{column_name}` to `{table_name}` with the current credentials."
        )

    if not _column_exists(table_name, column_name):
        raise RuntimeError(f"`{column_name}` still does not exist on `{table_name}` after DDL attempts.")
    return "created"


def _fetch_entity_ids(table_name: str, id_column: str) -> list[int]:
    _, api_key = _supabase_config()
    rows: list[int] = []
    offset = 0

    while True:
        query = urllib.parse.urlencode(
            {
                "select": id_column,
                "order": f"{id_column}.asc",
                "limit": PAGE_SIZE,
                "offset": offset,
            }
        )
        status, payload = _request_json(
            "GET",
            _table_url(f"{table_name}?{query}"),
            api_key,
        )
        if status != 200:
            raise RuntimeError(f"Expected 200 from `{table_name}`, got {status}.")
        if not isinstance(payload, list):
            raise RuntimeError(f"Expected list response from `{table_name}`, got {type(payload)!r}.")

        for row in payload:
            try:
                rows.append(int(row[id_column]))
            except (KeyError, TypeError, ValueError):
                continue

        if len(payload) < PAGE_SIZE:
            break
        offset += PAGE_SIZE

    return rows


def _update_jsonb_vector(
    *,
    table_name: str,
    id_column: str,
    entity_id: int,
    vector_column: str,
    vector: dict[int, float],
) -> None:
    _, api_key = _supabase_config()
    query = urllib.parse.urlencode({id_column: f"eq.{entity_id}"})
    _request_json(
        "PATCH",
        _table_url(f"{table_name}?{query}"),
        api_key,
        body=json.dumps({vector_column: vector}).encode("utf-8"),
        extra_headers={
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
    )


def _populate_table_vectors(
    *,
    table_name: str,
    id_column: str,
    vector_column: str,
    vectors_by_id: dict[int, dict[int, float]],
) -> dict[str, Any]:
    entity_ids = _fetch_entity_ids(table_name, id_column)
    failures: list[dict[str, Any]] = []
    updated_count = 0

    for entity_id in entity_ids:
        vector = vectors_by_id.get(entity_id, {})
        try:
            _update_jsonb_vector(
                table_name=table_name,
                id_column=id_column,
                entity_id=entity_id,
                vector_column=vector_column,
                vector=vector,
            )
            updated_count += 1
        except Exception as exc:
            failures.append(
                {
                    "id": entity_id,
                    "error": str(exc),
                }
            )

    return {
        "table": table_name,
        "id_column": id_column,
        "vector_column": vector_column,
        "row_count": len(entity_ids),
        "updated_count": updated_count,
        "failed_count": len(failures),
        "failures": failures,
    }


def embed_all_current_item_components_foodspace(
    *,
    strict: bool = False,
) -> dict[str, Any]:
    item_column_status = _ensure_jsonb_column(ITEMS_TABLE, ITEM_VECTOR_COLUMN)
    component_column_status = _ensure_jsonb_column(COMPONENTS_TABLE, COMPONENT_VECTOR_COLUMN)

    projection_data = load_foodspace_projection_data()
    component_vectors = build_component_fndds_vectors(
        projection_data.component_ingredient_rows,
        projection_data.ingredient_to_fndds,
        strict=strict,
    )
    item_vectors = build_item_fndds_vectors(
        component_vectors,
        projection_data.item_component_rows,
        strict=strict,
    )

    components_summary = _populate_table_vectors(
        table_name=COMPONENTS_TABLE,
        id_column=COMPONENT_ID_COLUMN,
        vector_column=COMPONENT_VECTOR_COLUMN,
        vectors_by_id=component_vectors,
    )
    items_summary = _populate_table_vectors(
        table_name=ITEMS_TABLE,
        id_column=ITEM_ID_COLUMN,
        vector_column=ITEM_VECTOR_COLUMN,
        vectors_by_id=item_vectors,
    )

    return {
        "strict": strict,
        "items_column_status": item_column_status,
        "components_column_status": component_column_status,
        "component_vector_count": len(component_vectors),
        "item_vector_count": len(item_vectors),
        "components": components_summary,
        "items": items_summary,
    }


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Populate items and components with FNDDS-space JSONB vectors."
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Fail if any ingredient or component in the projection chain is missing an FNDDS mapping.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    print(json.dumps(embed_all_current_item_components_foodspace(strict=args.strict), indent=2))
