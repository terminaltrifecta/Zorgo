"""Model helpers for the 128D user-space recommender."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Sequence

try:
    from ..userspace_embedding_common import (
        DEFAULT_METADATA_DIM,
        ModelConfig,
        create_model,
        recommend_component_edits,
        recommend_items,
        resolve_device,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        DEFAULT_METADATA_DIM,
        ModelConfig,
        create_model,
        recommend_component_edits,
        recommend_items,
        resolve_device,
    )


EMBEDDING_DIM = 128
DEFAULT_RECOMMENDATION_TEMPERATURE_128 = 4.0


def build_model_config_128(
    *,
    metadata_dim: int = DEFAULT_METADATA_DIM,
    device: str = "auto",
    recommendation_temperature: float = DEFAULT_RECOMMENDATION_TEMPERATURE_128,
) -> ModelConfig:
    return ModelConfig(
        embedding_dim=EMBEDDING_DIM,
        metadata_dim=metadata_dim,
        device=str(resolve_device(device)),
        enable_density=True,
        recommendation_temperature=recommendation_temperature,
    )


def create_model_128(
    training_data,
    *,
    metadata_dim: int = DEFAULT_METADATA_DIM,
    device: str = "auto",
    recommendation_temperature: float = DEFAULT_RECOMMENDATION_TEMPERATURE_128,
):
    return create_model(
        training_data,
        build_model_config_128(
            metadata_dim=metadata_dim,
            device=device,
            recommendation_temperature=recommendation_temperature,
        ),
    )


def recommend_items_128(model, training_data, *, user_key: str, top_k: int = 10, candidate_item_ids: Sequence[int] | None = None):
    return recommend_items(
        model,
        training_data,
        user_key=user_key,
        top_k=top_k,
        candidate_item_ids=candidate_item_ids,
    )


def recommend_component_edits_128(model, training_data, *, user_key: str, item_id: int, top_k: int = 5):
    return recommend_component_edits(model, training_data, user_key=user_key, item_id=item_id, top_k=top_k)
