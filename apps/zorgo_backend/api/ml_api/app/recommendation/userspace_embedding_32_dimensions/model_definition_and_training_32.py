"""Training entry points for the 32D user-space recommender."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

try:
    from .metadata_grabber_32 import grab_training_data_32
    from .model_funcs_32 import build_model_config_32
    from ..userspace_embedding_common import (
        create_model,
        pretrain_content_encoder,
        serialize_training_summary,
        train_recommender,
        write_json,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_32_dimensions.metadata_grabber_32 import (
        grab_training_data_32,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_32_dimensions.model_funcs_32 import (
        build_model_config_32,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        create_model,
        pretrain_content_encoder,
        serialize_training_summary,
        train_recommender,
        write_json,
    )


def train_model_32(
    *,
    device: str = "auto",
    metadata_dim: int = 256,
    pretrain_epochs: int = 25,
    train_epochs: int = 40,
    objective: str = "bpr",
    output_path: str | None = None,
):
    training_data = grab_training_data_32(metadata_dim=metadata_dim, device=device)
    config = build_model_config_32(metadata_dim=metadata_dim, device=device)
    model = create_model(training_data, config)
    pretrain_history = pretrain_content_encoder(model, training_data, epochs=pretrain_epochs)
    training_history = train_recommender(
        model,
        training_data,
        epochs=train_epochs,
        objective=objective,
    )
    summary = serialize_training_summary(
        config=config,
        training_data=training_data,
        pretrain_history=pretrain_history,
        training_history=training_history,
    )
    if output_path:
        checkpoint_path = Path(output_path)
        checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
        model.save_checkpoint(checkpoint_path, training_data)
        write_json(checkpoint_path.with_suffix(".json"), summary)
        summary["checkpoint_path"] = str(checkpoint_path)
    return model, training_data, summary


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train the 32D user-space recommender.")
    parser.add_argument(
        "--device",
        default="auto",
        help="Training device: auto, cpu, cuda, mps, or gpu.",
    )
    parser.add_argument("--metadata-dim", type=int, default=256)
    parser.add_argument("--pretrain-epochs", type=int, default=25)
    parser.add_argument("--train-epochs", type=int, default=40)
    parser.add_argument("--objective", default="bpr", choices=["bpr", "choice"])
    parser.add_argument("--output-path", default="")
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    _, _, summary = train_model_32(
        device=args.device,
        metadata_dim=args.metadata_dim,
        pretrain_epochs=args.pretrain_epochs,
        train_epochs=args.train_epochs,
        objective=args.objective,
        output_path=args.output_path or None,
    )
    print(json.dumps(summary, indent=2))
