"""Training entry points for the 128D user-space recommender."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

try:
    from .metadata_grabber_128 import grab_training_data_128
    from .model_funcs_128 import build_model_config_128
    from ..userspace_embedding_common import (
        create_model,
        fit_user_density_model,
        pretrain_content_encoder,
        serialize_training_summary,
        train_recommender,
        write_json,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_128_dimensions.metadata_grabber_128 import (
        grab_training_data_128,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_128_dimensions.model_funcs_128 import (
        build_model_config_128,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        create_model,
        fit_user_density_model,
        pretrain_content_encoder,
        serialize_training_summary,
        train_recommender,
        write_json,
    )


def train_model_128(
    *,
    device: str = "auto",
    metadata_dim: int = 256,
    pretrain_epochs: int = 30,
    train_epochs: int = 50,
    density_epochs: int = 15,
    objective: str = "choice",
    output_path: str | None = None,
    recommendation_temperature: float = 4.0,
):
    training_data = grab_training_data_128(metadata_dim=metadata_dim, device=device)
    config = build_model_config_128(
        metadata_dim=metadata_dim,
        device=device,
        recommendation_temperature=recommendation_temperature,
    )
    model = create_model(training_data, config)
    pretrain_history = pretrain_content_encoder(model, training_data, epochs=pretrain_epochs)
    training_history = train_recommender(
        model,
        training_data,
        epochs=train_epochs,
        objective=objective,
    )
    density_history = fit_user_density_model(model, training_data, epochs=density_epochs)
    summary = serialize_training_summary(
        config=config,
        training_data=training_data,
        pretrain_history=pretrain_history,
        training_history=training_history,
        density_history=density_history,
    )
    if output_path:
        checkpoint_path = Path(output_path)
        checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
        model.save_checkpoint(checkpoint_path, training_data)
        write_json(checkpoint_path.with_suffix(".json"), summary)
        summary["checkpoint_path"] = str(checkpoint_path)
    return model, training_data, summary


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train the 128D user-space recommender.")
    parser.add_argument(
        "--device",
        default="auto",
        help="Training device: auto, cpu, cuda, mps, or gpu.",
    )
    parser.add_argument("--metadata-dim", type=int, default=256)
    parser.add_argument("--pretrain-epochs", type=int, default=30)
    parser.add_argument("--train-epochs", type=int, default=50)
    parser.add_argument("--density-epochs", type=int, default=15)
    parser.add_argument("--objective", default="choice", choices=["bpr", "choice"])
    parser.add_argument("--output-path", default="")
    parser.add_argument("--recommendation-temperature", type=float, default=4.0)
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    _, _, summary = train_model_128(
        device=args.device,
        metadata_dim=args.metadata_dim,
        pretrain_epochs=args.pretrain_epochs,
        train_epochs=args.train_epochs,
        density_epochs=args.density_epochs,
        objective=args.objective,
        output_path=args.output_path or None,
        recommendation_temperature=args.recommendation_temperature,
    )
    print(json.dumps(summary, indent=2))
