"""Upload 128D latent vectors into the `userspace-128d` Supabase bucket."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

try:
    from .run_saved_model_128 import DEFAULT_BUCKET, DEFAULT_CHECKPOINT_PATH, generate_saved_model_vectors_128
    from ..userspace_embedding_common import upload_latent_vectors_to_vector_bucket
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_BUCKET,
        DEFAULT_CHECKPOINT_PATH,
        generate_saved_model_vectors_128,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        upload_latent_vectors_to_vector_bucket,
    )


def populate_vector_database_128(
    *,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    bucket: str = DEFAULT_BUCKET,
    output_dir: str | Path | None = None,
    write_local_files: bool = True,
) -> dict[str, Any]:
    payloads, summary = generate_saved_model_vectors_128(
        checkpoint_path=checkpoint_path,
        device=device,
        output_dir=output_dir,
        write_local_files=write_local_files,
    )
    index_results = upload_latent_vectors_to_vector_bucket(
        bucket=bucket,
        payloads=payloads,
    )
    summary["bucket"] = bucket
    summary["vector_bucket_url"] = (
        f"https://supabase.com/dashboard/project/dhnpoxorllfdobwftkyb/storage/vectors/buckets/{bucket}"
    )
    summary["indexes"] = index_results
    return summary


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Populate the `userspace-128d` bucket with 128D latent vectors.")
    parser.add_argument("--device", default="auto", help="Inference device: auto, cpu, cuda, mps, or gpu.")
    parser.add_argument("--checkpoint-path", default=str(DEFAULT_CHECKPOINT_PATH))
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    parser.add_argument("--output-dir", default="")
    parser.add_argument(
        "--skip-write",
        action="store_true",
        help="Upload without writing local JSON files first.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    summary = populate_vector_database_128(
        checkpoint_path=args.checkpoint_path,
        device=args.device,
        bucket=args.bucket,
        output_dir=args.output_dir or None,
        write_local_files=not args.skip_write,
    )
    print(json.dumps(summary, indent=2))
