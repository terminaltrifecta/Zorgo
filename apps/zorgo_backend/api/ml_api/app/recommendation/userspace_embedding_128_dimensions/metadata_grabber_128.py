"""Data-grabber entry points for the 128D user-space model."""

from __future__ import annotations

import sys
from pathlib import Path

try:
    from ..userspace_embedding_common import DEFAULT_METADATA_DIM, prepare_foodspace_training_data
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        DEFAULT_METADATA_DIM,
        prepare_foodspace_training_data,
    )


EMBEDDING_DIM = 128


def grab_training_data_128(
    *,
    metadata_dim: int = DEFAULT_METADATA_DIM,
    device: str = "auto",
):
    return prepare_foodspace_training_data(metadata_dim=metadata_dim, device=device)

