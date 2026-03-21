"""Remove duplicate FNDDS rows by food_code and rewrite the local CSV to match.

This script keeps the first row for each food_code based on this ordering:
1. food_code ascending
2. seq_num ascending
3. ingredient_code ascending
4. id ascending

All later rows for the same food_code are deleted from Supabase table
`fndds_ingredients`, and the local CSV snapshot is rewritten with only the kept
rows.
"""

from __future__ import annotations

import csv
import json
import urllib.parse
from pathlib import Path
from typing import Any

try:
    from .create_fndds_table import _request_json, _supabase_config
except ImportError:
    from apps.zorgo_backend.lib.food_recommendation_service.fndds_database_creation.create_fndds_table import _request_json, _supabase_config


TABLE_NAME = "fndds_ingredients"
CSV_PATH = Path(__file__).resolve().with_name("fndds_ingredients.csv")
PAGE_SIZE = 1000
DELETE_BATCH_SIZE = 200


def _table_url(path: str) -> str:
    supabase_url, _ = _supabase_config()
    return f"{supabase_url}/rest/v1/{path.lstrip('/')}"


def fetch_all_rows() -> list[dict[str, Any]]:
    _, api_key = _supabase_config()
    rows: list[dict[str, Any]] = []
    offset = 0

    while True:
        query = urllib.parse.urlencode(
            {
                "select": "*",
                "order": "food_code.asc,seq_num.asc,ingredient_code.asc,id.asc",
                "limit": PAGE_SIZE,
                "offset": offset,
            }
        )
        _, page = _request_json("GET", _table_url(f"{TABLE_NAME}?{query}"), api_key)
        if not isinstance(page, list):
            raise RuntimeError(f"Expected a list response from `{TABLE_NAME}`, got {type(page)!r}.")
        rows.extend(page)
        if len(page) < PAGE_SIZE:
            break
        offset += PAGE_SIZE

    return rows


def partition_rows(rows: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[int]]:
    kept_rows: list[dict[str, Any]] = []
    duplicate_ids: list[int] = []
    seen_food_codes: set[str] = set()

    for row in rows:
        food_code = str(row.get("food_code") or "").strip()
        if not food_code:
            kept_rows.append(row)
            continue

        row_id = row.get("id")
        if food_code in seen_food_codes:
            if row_id is None:
                raise ValueError(f"Duplicate food_code `{food_code}` is missing an `id` for deletion.")
            duplicate_ids.append(int(row_id))
            continue

        seen_food_codes.add(food_code)
        kept_rows.append(row)

    return kept_rows, duplicate_ids


def delete_rows_by_id(row_ids: list[int]) -> int:
    if not row_ids:
        return 0

    _, api_key = _supabase_config()
    deleted_count = 0

    for start in range(0, len(row_ids), DELETE_BATCH_SIZE):
        batch = row_ids[start : start + DELETE_BATCH_SIZE]
        joined_ids = ",".join(str(row_id) for row_id in batch)
        query = urllib.parse.urlencode({"id": f"in.({joined_ids})"})
        _request_json(
            "DELETE",
            _table_url(f"{TABLE_NAME}?{query}"),
            api_key,
            extra_headers={"Prefer": "return=minimal"},
        )
        deleted_count += len(batch)

    return deleted_count


def rewrite_local_csv(rows: list[dict[str, Any]]) -> None:
    if not rows:
        raise ValueError("Cannot rewrite the local CSV with zero rows.")

    fieldnames = list(rows[0].keys())
    with CSV_PATH.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def clean_fndds_database() -> dict[str, Any]:
    rows = fetch_all_rows()
    kept_rows, duplicate_ids = partition_rows(rows)
    deleted_count = delete_rows_by_id(duplicate_ids)
    rewrite_local_csv(kept_rows)

    return {
        "table": TABLE_NAME,
        "csv_path": str(CSV_PATH),
        "original_row_count": len(rows),
        "kept_row_count": len(kept_rows),
        "deleted_row_count": deleted_count,
        "duplicate_food_code_count": len(duplicate_ids),
    }


if __name__ == "__main__":
    print(json.dumps(clean_fndds_database(), indent=2))
