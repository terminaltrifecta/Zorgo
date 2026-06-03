"""Download a one-time local snapshot of the tables required for userspace training."""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

try:
    from .userspace_embedding_common import (
        LOCAL_TABLE_SNAPSHOT_DIR_ENV,
        USERSPACE_TRAINING_TABLES,
        fetch_table_rows,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[4]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        LOCAL_TABLE_SNAPSHOT_DIR_ENV,
        USERSPACE_TRAINING_TABLES,
        fetch_table_rows,
    )


DEFAULT_OUTPUT_DIR = Path(__file__).with_name("userspace_training_snapshot")
TABLE_ORDER_BY_NAME = {
    "items": "item_id.asc",
    "components": "id.asc",
    "base_items": "base_item_id.asc",
    "item_components": "item_id.asc,component_id.asc",
    "orders": "order_id.asc",
    "order_items": "order_item_id.asc",
    "order_item_components": "order_item_id.asc,component_id.asc",
    "locations": "location_id.asc",
    "franchises": "franchise_id.asc",
}


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def download_userspace_training_snapshot(
    *,
    output_dir: str | Path = DEFAULT_OUTPUT_DIR,
) -> dict[str, Any]:
    os.environ.pop(LOCAL_TABLE_SNAPSHOT_DIR_ENV, None)

    target_dir = Path(output_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    manifest: dict[str, Any] = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "output_dir": str(target_dir),
        "tables": {},
    }

    for table_name in USERSPACE_TRAINING_TABLES:
        rows = fetch_table_rows(
            table_name,
            order=TABLE_ORDER_BY_NAME.get(table_name),
            allow_missing=True,
        )
        table_path = target_dir / f"{table_name}.json"
        _write_json(table_path, rows)
        manifest["tables"][table_name] = {
            "row_count": len(rows),
            "path": str(table_path),
        }

    manifest_path = target_dir / "manifest.json"
    _write_json(manifest_path, manifest)
    manifest["manifest_path"] = str(manifest_path)
    return manifest


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Download the tables needed for userspace training into a local snapshot directory."
    )
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR))
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    print(
        json.dumps(
            download_userspace_training_snapshot(output_dir=args.output_dir),
            indent=2,
        )
    )
