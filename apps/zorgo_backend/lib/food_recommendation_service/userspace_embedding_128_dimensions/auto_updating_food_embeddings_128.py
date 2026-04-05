"""Automatically update 128D food/item embeddings from daily orders."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

try:
    from .run_saved_model_128 import DEFAULT_BUCKET, DEFAULT_CHECKPOINT_PATH, DEFAULT_OUTPUT_FILENAMES
    from ..auto_updating_embeddings_common import (
        listen_for_daily_food_embedding_updates,
        process_daily_food_embedding_updates_once,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_BUCKET,
        DEFAULT_CHECKPOINT_PATH,
        DEFAULT_OUTPUT_FILENAMES,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.auto_updating_embeddings_common import (
        listen_for_daily_food_embedding_updates,
        process_daily_food_embedding_updates_once,
    )


DEFAULT_STATE_PATH = Path(__file__).with_name(".auto_updating_food_embeddings_128.state.json")
DEFAULT_LOCK_PATH = Path(__file__).with_name(".userspace_128d_weights.lock")


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Continuously update 128D item embeddings from completed UTC-order days.")
    parser.add_argument("--device", default="auto", help="Runtime device: auto, cpu, cuda, mps, or gpu.")
    parser.add_argument("--checkpoint-path", default=str(DEFAULT_CHECKPOINT_PATH))
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    parser.add_argument("--output-path", default=str(Path(__file__).with_name(DEFAULT_OUTPUT_FILENAMES["items"])))
    parser.add_argument("--state-path", default=str(DEFAULT_STATE_PATH))
    parser.add_argument("--lock-path", default=str(DEFAULT_LOCK_PATH))
    parser.add_argument("--poll-interval-seconds", type=float, default=900.0)
    parser.add_argument("--steps-per-event", type=int, default=1)
    parser.add_argument(
        "--skip-global-matrices-update",
        dest="update_global_matrices",
        action="store_false",
        help="Keep the shared W/M content matrices fixed during daily food updates.",
    )
    parser.add_argument(
        "--target-day",
        default="",
        help="Optional UTC day in YYYY-MM-DD format to process immediately.",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Process pending days once and exit.",
    )
    parser.set_defaults(update_global_matrices=True)
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    if args.once or args.target_day:
        summary = process_daily_food_embedding_updates_once(
            checkpoint_path=args.checkpoint_path,
            bucket=args.bucket,
            local_output_path=args.output_path,
            state_path=args.state_path,
            lock_path=args.lock_path,
            device=args.device,
            steps_per_event=args.steps_per_event,
            update_global_matrices=args.update_global_matrices,
            objective="choice",
            target_day=args.target_day or None,
        )
        print(json.dumps(summary, indent=2))
    else:
        listen_for_daily_food_embedding_updates(
            checkpoint_path=args.checkpoint_path,
            bucket=args.bucket,
            local_output_path=args.output_path,
            state_path=args.state_path,
            lock_path=args.lock_path,
            device=args.device,
            poll_interval_seconds=args.poll_interval_seconds,
            steps_per_event=args.steps_per_event,
            update_global_matrices=args.update_global_matrices,
            objective="choice",
        )
