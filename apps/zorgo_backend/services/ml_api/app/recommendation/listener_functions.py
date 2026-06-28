"""Polling listeners for newly created item and component foodspace vectors."""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
from pathlib import Path
from typing import Any

try:
    from .embed_current_item_components_foodspace import (
        COMPONENT_ID_COLUMN,
        COMPONENT_VECTOR_COLUMN,
        COMPONENTS_TABLE,
        ITEM_ID_COLUMN,
        ITEM_VECTOR_COLUMN,
        ITEMS_TABLE,
        _ensure_jsonb_column,
        _update_jsonb_vector,
    )
    from .fndds_database_creation.create_fndds_table import _request_json, _supabase_config
    from .food_embedding_foodspace_functions import (
        get_component_fndds_vector,
        get_item_fndds_vector,
        load_foodspace_projection_data,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[4]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.embed_current_item_components_foodspace import (
        COMPONENT_ID_COLUMN,
        COMPONENT_VECTOR_COLUMN,
        COMPONENTS_TABLE,
        ITEM_ID_COLUMN,
        ITEM_VECTOR_COLUMN,
        ITEMS_TABLE,
        _ensure_jsonb_column,
        _update_jsonb_vector,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.fndds_database_creation.create_fndds_table import (
        _request_json,
        _supabase_config,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.food_embedding_foodspace_functions import (
        get_component_fndds_vector,
        get_item_fndds_vector,
        load_foodspace_projection_data,
    )


PAGE_SIZE = 1000


def _table_url(path: str) -> str:
    supabase_url, _ = _supabase_config()
    return f"{supabase_url}/rest/v1/{path.lstrip('/')}"


def fetch_latest_entity_id(table_name: str, id_column: str) -> int:
    _, api_key = _supabase_config()
    query = urllib.parse.urlencode(
        {
            "select": id_column,
            "order": f"{id_column}.desc",
            "limit": 1,
        }
    )
    status, payload = _request_json(
        "GET",
        _table_url(f"{table_name}?{query}"),
        api_key,
    )
    if status != 200 or not isinstance(payload, list) or not payload:
        return 0
    try:
        return int(payload[0][id_column])
    except (KeyError, TypeError, ValueError):
        return 0


def fetch_new_entity_ids(
    table_name: str,
    id_column: str,
    *,
    min_id_exclusive: int | None = None,
    limit: int = PAGE_SIZE,
) -> list[int]:
    _, api_key = _supabase_config()
    query_params: dict[str, Any] = {
        "select": id_column,
        "order": f"{id_column}.asc",
        "limit": limit,
    }
    if min_id_exclusive is not None:
        query_params[id_column] = f"gt.{min_id_exclusive}"

    query = urllib.parse.urlencode(query_params)
    status, payload = _request_json(
        "GET",
        _table_url(f"{table_name}?{query}"),
        api_key,
    )
    if status != 200:
        raise RuntimeError(f"Expected 200 from `{table_name}`, got {status}.")
    if not isinstance(payload, list):
        raise RuntimeError(f"Expected list response from `{table_name}`, got {type(payload)!r}.")

    entity_ids: list[int] = []
    for row in payload:
        try:
            entity_ids.append(int(row[id_column]))
        except (KeyError, TypeError, ValueError):
            continue
    return entity_ids


def process_new_components_once(
    *,
    min_component_id_exclusive: int | None = None,
    limit: int = PAGE_SIZE,
    strict: bool = False,
    projection_data: Any | None = None,
) -> dict[str, Any]:
    _ensure_jsonb_column(COMPONENTS_TABLE, COMPONENT_VECTOR_COLUMN)
    component_ids = fetch_new_entity_ids(
        COMPONENTS_TABLE,
        COMPONENT_ID_COLUMN,
        min_id_exclusive=min_component_id_exclusive,
        limit=limit,
    )

    failures: list[dict[str, Any]] = []
    processed: list[dict[str, Any]] = []
    shared_projection_data = projection_data
    if component_ids and shared_projection_data is None:
        shared_projection_data = load_foodspace_projection_data()

    for component_id in component_ids:
        try:
            vector = get_component_fndds_vector(
                component_id,
                data=shared_projection_data,
                strict=strict,
            )
            _update_jsonb_vector(
                table_name=COMPONENTS_TABLE,
                id_column=COMPONENT_ID_COLUMN,
                entity_id=component_id,
                vector_column=COMPONENT_VECTOR_COLUMN,
                vector=vector,
            )
            processed.append(
                {
                    "component_id": component_id,
                    "nonzero_dimensions": len(vector),
                }
            )
        except Exception as exc:
            failures.append(
                {
                    "component_id": component_id,
                    "error": str(exc),
                }
            )

    return {
        "table": COMPONENTS_TABLE,
        "id_column": COMPONENT_ID_COLUMN,
        "vector_column": COMPONENT_VECTOR_COLUMN,
        "checked_count": len(component_ids),
        "processed_count": len(processed),
        "failed_count": len(failures),
        "processed": processed,
        "failures": failures,
        "next_min_id_exclusive": max(component_ids, default=min_component_id_exclusive or 0),
    }


def process_new_items_once(
    *,
    min_item_id_exclusive: int | None = None,
    limit: int = PAGE_SIZE,
    strict: bool = False,
    projection_data: Any | None = None,
) -> dict[str, Any]:
    _ensure_jsonb_column(ITEMS_TABLE, ITEM_VECTOR_COLUMN)
    item_ids = fetch_new_entity_ids(
        ITEMS_TABLE,
        ITEM_ID_COLUMN,
        min_id_exclusive=min_item_id_exclusive,
        limit=limit,
    )

    failures: list[dict[str, Any]] = []
    processed: list[dict[str, Any]] = []
    shared_projection_data = projection_data
    if item_ids and shared_projection_data is None:
        shared_projection_data = load_foodspace_projection_data()

    for item_id in item_ids:
        try:
            vector = get_item_fndds_vector(
                item_id,
                data=shared_projection_data,
                strict=strict,
            )
            _update_jsonb_vector(
                table_name=ITEMS_TABLE,
                id_column=ITEM_ID_COLUMN,
                entity_id=item_id,
                vector_column=ITEM_VECTOR_COLUMN,
                vector=vector,
            )
            processed.append(
                {
                    "item_id": item_id,
                    "nonzero_dimensions": len(vector),
                }
            )
        except Exception as exc:
            failures.append(
                {
                    "item_id": item_id,
                    "error": str(exc),
                }
            )

    return {
        "table": ITEMS_TABLE,
        "id_column": ITEM_ID_COLUMN,
        "vector_column": ITEM_VECTOR_COLUMN,
        "checked_count": len(item_ids),
        "processed_count": len(processed),
        "failed_count": len(failures),
        "processed": processed,
        "failures": failures,
        "next_min_id_exclusive": max(item_ids, default=min_item_id_exclusive or 0),
    }


def process_new_items_and_components_once(
    *,
    min_item_id_exclusive: int | None = None,
    min_component_id_exclusive: int | None = None,
    limit: int = PAGE_SIZE,
    strict: bool = False,
) -> dict[str, Any]:
    _ensure_jsonb_column(ITEMS_TABLE, ITEM_VECTOR_COLUMN)
    _ensure_jsonb_column(COMPONENTS_TABLE, COMPONENT_VECTOR_COLUMN)

    item_ids = fetch_new_entity_ids(
        ITEMS_TABLE,
        ITEM_ID_COLUMN,
        min_id_exclusive=min_item_id_exclusive,
        limit=limit,
    )
    component_ids = fetch_new_entity_ids(
        COMPONENTS_TABLE,
        COMPONENT_ID_COLUMN,
        min_id_exclusive=min_component_id_exclusive,
        limit=limit,
    )

    projection_data = None
    if item_ids or component_ids:
        projection_data = load_foodspace_projection_data()

    components_summary = process_new_components_once(
        min_component_id_exclusive=min_component_id_exclusive,
        limit=limit,
        strict=strict,
        projection_data=projection_data,
    )
    items_summary = process_new_items_once(
        min_item_id_exclusive=min_item_id_exclusive,
        limit=limit,
        strict=strict,
        projection_data=projection_data,
    )

    return {
        "strict": strict,
        "components": components_summary,
        "items": items_summary,
    }


def listen_for_new_items_and_components(
    *,
    poll_interval_seconds: float = 15.0,
    process_existing: bool = False,
    limit: int = PAGE_SIZE,
    strict: bool = False,
) -> None:
    _ensure_jsonb_column(ITEMS_TABLE, ITEM_VECTOR_COLUMN)
    _ensure_jsonb_column(COMPONENTS_TABLE, COMPONENT_VECTOR_COLUMN)

    last_item_id = 0 if process_existing else fetch_latest_entity_id(ITEMS_TABLE, ITEM_ID_COLUMN)
    last_component_id = (
        0 if process_existing else fetch_latest_entity_id(COMPONENTS_TABLE, COMPONENT_ID_COLUMN)
    )

    while True:
        summary = process_new_items_and_components_once(
            min_item_id_exclusive=last_item_id,
            min_component_id_exclusive=last_component_id,
            limit=limit,
            strict=strict,
        )
        print(json.dumps(summary, indent=2), flush=True)
        last_item_id = int(summary["items"]["next_min_id_exclusive"])
        last_component_id = int(summary["components"]["next_min_id_exclusive"])
        time.sleep(poll_interval_seconds)


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Listen for new items and components and populate their FNDDS-space vectors."
    )
    parser.add_argument(
        "--poll-interval",
        type=float,
        default=15.0,
        help="Polling interval in seconds.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=PAGE_SIZE,
        help="Maximum number of new rows to process per table on each poll.",
    )
    parser.add_argument(
        "--process-existing",
        action="store_true",
        help="Start from id 0 so existing items/components are also processed.",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Fail when a required FNDDS mapping is missing instead of silently skipping it.",
    )
    parser.add_argument(
        "--run-once",
        action="store_true",
        help="Process one polling iteration and exit.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    if args.run_once:
        item_start = 0 if args.process_existing else fetch_latest_entity_id(ITEMS_TABLE, ITEM_ID_COLUMN)
        component_start = (
            0 if args.process_existing else fetch_latest_entity_id(COMPONENTS_TABLE, COMPONENT_ID_COLUMN)
        )
        print(
            json.dumps(
                process_new_items_and_components_once(
                    min_item_id_exclusive=item_start,
                    min_component_id_exclusive=component_start,
                    limit=args.limit,
                    strict=args.strict,
                ),
                indent=2,
            )
        )
    else:
        listen_for_new_items_and_components(
            poll_interval_seconds=args.poll_interval,
            process_existing=args.process_existing,
            limit=args.limit,
            strict=args.strict,
        )
