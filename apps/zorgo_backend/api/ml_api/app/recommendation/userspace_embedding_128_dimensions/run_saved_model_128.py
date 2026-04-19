"""Generate latent vectors from the saved 128D checkpoint."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

try:
    from ..userspace_embedding_common import (
        build_latent_vector_payloads,
        load_trained_model_artifacts,
        write_json,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        build_latent_vector_payloads,
        load_trained_model_artifacts,
        write_json,
    )


DEFAULT_BUCKET = "userspace-128d"
DEFAULT_CHECKPOINT_PATH = Path(__file__).with_name("userspace_128d_weights.pt")
DEFAULT_OUTPUT_FILENAMES = {
    "items": "item_latent_vectors_128.json",
    "components": "component_latent_vectors_128.json",
    "users": "user_latent_vectors_128.json",
}


def generate_saved_model_vectors_128(
    *,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    output_dir: str | Path | None = None,
    write_local_files: bool = True,
) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    checkpoint = Path(checkpoint_path) if checkpoint_path else DEFAULT_CHECKPOINT_PATH
    artifacts = load_trained_model_artifacts(checkpoint, device=device)
    payloads = build_latent_vector_payloads(artifacts)

    summary: dict[str, Any] = {
        "bucket": DEFAULT_BUCKET,
        "checkpoint_path": str(checkpoint),
        "device": str(artifacts.device),
        "embedding_dim": artifacts.config.embedding_dim,
        "item_count": payloads["items"]["count"],
        "component_count": payloads["components"]["count"],
        "user_count": payloads["users"]["count"],
    }

    if write_local_files:
        target_dir = Path(output_dir) if output_dir else checkpoint.parent
        target_dir.mkdir(parents=True, exist_ok=True)
        output_paths: dict[str, str] = {}
        for entity_name, filename in DEFAULT_OUTPUT_FILENAMES.items():
            path = target_dir / filename
            write_json(path, payloads[entity_name])
            output_paths[entity_name] = str(path)
        summary["output_paths"] = output_paths

    return payloads, summary


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate latent vectors from the saved 128D checkpoint.")
    parser.add_argument("--device", default="auto", help="Inference device: auto, cpu, cuda, mps, or gpu.")
    parser.add_argument("--checkpoint-path", default=str(DEFAULT_CHECKPOINT_PATH))
    parser.add_argument("--output-dir", default="")
    parser.add_argument(
        "--skip-write",
        action="store_true",
        help="Build payloads without writing local JSON files.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    _, summary = generate_saved_model_vectors_128(
        checkpoint_path=args.checkpoint_path,
        device=args.device,
        output_dir=args.output_dir or None,
        write_local_files=not args.skip_write,
    )
    print(json.dumps(summary, indent=2))
