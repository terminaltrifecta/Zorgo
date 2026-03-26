"""Link current Zorgo ingredients to FNDDS food codes.

This stores the chosen FNDDS food_code in the existing
`zorgo_ingredients.fndds_ingredient_code` column.
"""

from __future__ import annotations

import argparse
import json
import time
import urllib.parse
from dataclasses import dataclass
from typing import Any

try:
    from ..fndds_database_creation.create_fndds_table import (
        _request_json,
        _run_sql_via_pg_meta,
        _run_sql_via_rpc,
        _supabase_config,
    )
    from ..food_space_embedding_function import embed_ingredient_in_fndds
except ImportError:
    from apps.zorgo_backend.lib.food_recommendation_service.fndds_database_creation.create_fndds_table import (
        _request_json,
        _run_sql_via_pg_meta,
        _run_sql_via_rpc,
        _supabase_config,
    )
    from food_space_embedding_function import embed_ingredient_in_fndds


TABLE_NAME = "zorgo_ingredients"
LINK_COLUMN = "fndds_ingredient_code"
PAGE_SIZE = 1000


@dataclass(frozen=True)
class ZorgoIngredient:
    id: int
    name: str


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


def _ensure_link_column() -> str:
    if _column_exists(TABLE_NAME, LINK_COLUMN):
        return "existing"

    statements = [
        f"alter table public.{TABLE_NAME} add column if not exists {LINK_COLUMN} bigint",
        f"create index if not exists idx_{TABLE_NAME}_{LINK_COLUMN} on public.{TABLE_NAME} ({LINK_COLUMN})",
    ]

    for statement in statements:
        if _run_sql_via_rpc(statement):
            continue
        if _run_sql_via_pg_meta(statement):
            continue
        raise RuntimeError(
            f"Unable to add `{LINK_COLUMN}` to `{TABLE_NAME}` with the current credentials."
        )

    if not _column_exists(TABLE_NAME, LINK_COLUMN):
        raise RuntimeError(f"`{LINK_COLUMN}` still does not exist on `{TABLE_NAME}` after DDL attempts.")
    return "created"


def fetch_zorgo_ingredients() -> list[ZorgoIngredient]:
    _, api_key = _supabase_config()
    payload: list[dict[str, Any]] = []
    offset = 0

    while True:
        query = urllib.parse.urlencode(
            {
                "select": "id,name",
                "order": "id.asc",
                "limit": PAGE_SIZE,
                "offset": offset,
            }
        )
        _, page = _request_json("GET", _table_url(f"{TABLE_NAME}?{query}"), api_key)
        if not isinstance(page, list):
            raise RuntimeError(f"Expected a list response from `{TABLE_NAME}`, got {type(page)!r}.")
        payload.extend(page)
        if len(page) < PAGE_SIZE:
            break
        offset += PAGE_SIZE

    ingredients: list[ZorgoIngredient] = []
    for row in payload:
        try:
            ingredient_id = int(row["id"])
        except (KeyError, TypeError, ValueError):
            continue
        ingredient_name = str(row.get("name") or "").strip()
        if not ingredient_name:
            continue
        ingredients.append(ZorgoIngredient(id=ingredient_id, name=ingredient_name))
    return ingredients


def fetch_unlinked_zorgo_ingredients(
    *,
    min_id_exclusive: int | None = None,
    limit: int = PAGE_SIZE,
) -> list[ZorgoIngredient]:
    _, api_key = _supabase_config()
    query_params: dict[str, Any] = {
        "select": "id,name",
        "order": "id.asc",
        "limit": limit,
        LINK_COLUMN: "is.null",
    }
    if min_id_exclusive is not None:
        query_params["id"] = f"gt.{min_id_exclusive}"

    query = urllib.parse.urlencode(query_params)
    _, page = _request_json("GET", _table_url(f"{TABLE_NAME}?{query}"), api_key)
    if not isinstance(page, list):
        raise RuntimeError(f"Expected a list response from `{TABLE_NAME}`, got {type(page)!r}.")

    ingredients: list[ZorgoIngredient] = []
    for row in page:
        try:
            ingredient_id = int(row["id"])
        except (KeyError, TypeError, ValueError):
            continue
        ingredient_name = str(row.get("name") or "").strip()
        if not ingredient_name:
            continue
        ingredients.append(ZorgoIngredient(id=ingredient_id, name=ingredient_name))
    return ingredients


def fetch_latest_zorgo_ingredient_id() -> int:
    _, api_key = _supabase_config()
    query = urllib.parse.urlencode({"select": "id", "order": "id.desc", "limit": 1})
    _, page = _request_json("GET", _table_url(f"{TABLE_NAME}?{query}"), api_key)
    if not isinstance(page, list) or not page:
        return 0
    try:
        return int(page[0]["id"])
    except (KeyError, TypeError, ValueError):
        return 0


def update_zorgo_ingredient_link(ingredient_id: int, fndds_food_code: int) -> None:
    _, api_key = _supabase_config()
    query = urllib.parse.urlencode({"id": f"eq.{ingredient_id}"})
    _request_json(
        "PATCH",
        _table_url(f"{TABLE_NAME}?{query}"),
        api_key,
        body=json.dumps({LINK_COLUMN: int(fndds_food_code)}).encode("utf-8"),
        extra_headers={
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
    )


def process_zorgo_ingredient(ingredient: ZorgoIngredient) -> dict[str, Any]:
    fndds_food_code = embed_ingredient_in_fndds(ingredient.name)
    update_zorgo_ingredient_link(ingredient.id, fndds_food_code)
    return {
        "id": ingredient.id,
        "name": ingredient.name,
        "fndds_food_code": fndds_food_code,
    }


def embed_all_current_ingredients() -> dict[str, Any]:
    column_status = _ensure_link_column()
    ingredients = fetch_zorgo_ingredients()
    failures: list[dict[str, Any]] = []
    updated_count = 0

    for ingredient in ingredients:
        try:
            process_zorgo_ingredient(ingredient)
            updated_count += 1
        except Exception as exc:
            failures.append(
                {
                    "id": ingredient.id,
                    "name": ingredient.name,
                    "error": str(exc),
                }
            )

    return {
        "table": TABLE_NAME,
        "link_column": LINK_COLUMN,
        "column_status": column_status,
        "total_ingredients": len(ingredients),
        "updated_count": updated_count,
        "failed_count": len(failures),
        "failures": failures,
    }


def process_new_zorgo_ingredients_once(
    *,
    min_id_exclusive: int | None = None,
    limit: int = PAGE_SIZE,
) -> dict[str, Any]:
    _ensure_link_column()
    ingredients = fetch_unlinked_zorgo_ingredients(
        min_id_exclusive=min_id_exclusive,
        limit=limit,
    )
    failures: list[dict[str, Any]] = []
    processed: list[dict[str, Any]] = []

    for ingredient in ingredients:
        try:
            processed.append(process_zorgo_ingredient(ingredient))
        except Exception as exc:
            failures.append(
                {
                    "id": ingredient.id,
                    "name": ingredient.name,
                    "error": str(exc),
                }
            )

    return {
        "table": TABLE_NAME,
        "link_column": LINK_COLUMN,
        "checked_count": len(ingredients),
        "processed_count": len(processed),
        "failed_count": len(failures),
        "processed": processed,
        "failures": failures,
        "next_min_id_exclusive": max((ingredient.id for ingredient in ingredients), default=min_id_exclusive or 0),
    }


def listen_for_new_zorgo_ingredients(
    *,
    poll_interval_seconds: float = 15.0,
    process_existing_unlinked: bool = False,
) -> None:
    _ensure_link_column()
    last_seen_id = 0 if process_existing_unlinked else fetch_latest_zorgo_ingredient_id()

    while True:
        summary = process_new_zorgo_ingredients_once(min_id_exclusive=last_seen_id)
        print(json.dumps(summary, indent=2), flush=True)
        last_seen_id = int(summary["next_min_id_exclusive"])
        time.sleep(poll_interval_seconds)


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Populate Zorgo ingredients with FNDDS food codes.")
    parser.add_argument(
        "--listen",
        action="store_true",
        help="Poll for newly added zorgo_ingredients rows and link them as they appear.",
    )
    parser.add_argument(
        "--poll-interval",
        type=float,
        default=15.0,
        help="Polling interval in seconds when using --listen.",
    )
    parser.add_argument(
        "--process-existing-unlinked",
        action="store_true",
        help="When using --listen, also process existing rows that still have a null link.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    if args.listen:
        listen_for_new_zorgo_ingredients(
            poll_interval_seconds=args.poll_interval,
            process_existing_unlinked=args.process_existing_unlinked,
        )
    else:
        print(json.dumps(embed_all_current_ingredients(), indent=2))
