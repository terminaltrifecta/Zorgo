"""Recommendation helpers backed by the saved 128D checkpoint."""

from __future__ import annotations

from functools import lru_cache
import random
import sys
from pathlib import Path
from typing import Any

try:
    from .run_saved_model_128 import DEFAULT_CHECKPOINT_PATH
    from ..userspace_embedding_common import (
        LoadedModelArtifacts,
        fetch_table_rows,
        load_trained_model_artifacts,
        recommendation_probabilities,
    )
except ImportError:
    repo_root = Path(__file__).resolve().parents[5]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_CHECKPOINT_PATH,
    )
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        LoadedModelArtifacts,
        fetch_table_rows,
        load_trained_model_artifacts,
        recommendation_probabilities,
    )


def load_saved_model_artifacts_128(
    *,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
) -> LoadedModelArtifacts:
    checkpoint = Path(checkpoint_path) if checkpoint_path else DEFAULT_CHECKPOINT_PATH
    return load_trained_model_artifacts(checkpoint, device=device)


@lru_cache(maxsize=1)
def _location_rows() -> tuple[dict[str, Any], ...]:
    return tuple(fetch_table_rows("locations", order="location_id.asc", allow_missing=True))


@lru_cache(maxsize=1)
def _base_item_rows() -> tuple[dict[str, Any], ...]:
    return tuple(fetch_table_rows("base_items", order="base_item_id.asc", allow_missing=True))


def clear_saved_model_static_caches_128() -> None:
    _location_rows.cache_clear()
    _base_item_rows.cache_clear()


def _resolve_franchise_id_for_restaurant(restaurant_id: int) -> int:
    for row in _location_rows():
        try:
            location_id = int(row["location_id"])
        except (KeyError, TypeError, ValueError):
            continue
        if location_id != int(restaurant_id):
            continue
        franchise_id = row.get("franchise_id")
        if franchise_id is None:
            break
        try:
            return int(franchise_id)
        except (TypeError, ValueError):
            break
    return int(restaurant_id)


def _candidate_item_ids_for_restaurant(
    *,
    artifacts: LoadedModelArtifacts,
    restaurant_id: int,
) -> list[int]:
    franchise_id = _resolve_franchise_id_for_restaurant(restaurant_id)

    allowed_base_item_ids: set[int] = set()
    for row in _base_item_rows():
        try:
            row_franchise_id = int(row["franchise_id"])
        except (KeyError, TypeError, ValueError):
            continue
        if row_franchise_id != franchise_id:
            continue

        base_item_value = row.get("base_item_id")
        if base_item_value is None:
            base_item_value = row.get("item_id")
        try:
            allowed_base_item_ids.add(int(base_item_value))
        except (TypeError, ValueError):
            continue

    if not allowed_base_item_ids:
        return sorted(artifacts.item_ids)

    candidate_item_ids: list[int] = []
    for item_id in artifacts.item_ids:
        base_item_value = artifacts.item_rows.get(item_id, {}).get("base_item_id")
        if base_item_value is None:
            continue
        try:
            base_item_id = int(base_item_value)
        except (TypeError, ValueError):
            continue
        if base_item_id in allowed_base_item_ids:
            candidate_item_ids.append(item_id)
    return sorted(candidate_item_ids) if candidate_item_ids else sorted(artifacts.item_ids)


def _scored_probability_rows(
    *,
    artifacts: LoadedModelArtifacts,
    user_key: str,
    candidate_item_ids: list[int],
) -> list[dict[str, Any]]:
    user_key_to_index = {value: index for index, value in enumerate(artifacts.user_keys)}
    item_id_to_index = {value: index for index, value in enumerate(artifacts.item_ids)}

    user_index = user_key_to_index.get(user_key)
    if user_index is None:
        raise KeyError(f"Unknown user key: {user_key}")

    candidate_indices = [item_id_to_index[item_id] for item_id in candidate_item_ids if item_id in item_id_to_index]
    if not candidate_indices:
        return []

    try:
        import torch
    except ImportError as exc:  # pragma: no cover - dependency presence is environment-specific.
        raise ImportError("PyTorch is required to score saved-model recommendations.") from exc

    user_tensor = torch.full(
        (len(candidate_indices),),
        fill_value=user_index,
        dtype=torch.long,
        device=artifacts.device,
    )
    item_tensor = torch.tensor(candidate_indices, dtype=torch.long, device=artifacts.device)

    with torch.no_grad():
        item_embeddings = artifacts.model.item_embedding(
            item_tensor,
            artifacts.item_foodspace[item_tensor],
            artifacts.item_metadata[item_tensor],
        )
        scores = artifacts.model.score_embeddings(user_tensor, item_tensor, item_embeddings)
        probabilities = recommendation_probabilities(
            scores,
            temperature=artifacts.config.recommendation_temperature,
        )

    ranked_rows = [
        {
            "item_id": artifacts.item_ids[item_index],
            "score": float(score.item()),
            "probability": float(probability.item()),
            "name": artifacts.item_rows.get(artifacts.item_ids[item_index], {}).get("name"),
        }
        for item_index, score, probability in zip(candidate_indices, scores, probabilities)
    ]
    ranked_rows.sort(key=lambda row: row["score"], reverse=True)
    return ranked_rows


def recommend_top_items_128(
    *,
    user_key: str,
    restaurant_id: int,
    top_k: int = 5,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    artifacts: LoadedModelArtifacts | None = None,
) -> list[dict[str, Any]]:
    loaded_artifacts = artifacts or load_saved_model_artifacts_128(
        checkpoint_path=checkpoint_path,
        device=device,
    )
    candidate_item_ids = _candidate_item_ids_for_restaurant(
        artifacts=loaded_artifacts,
        restaurant_id=restaurant_id,
    )
    ranked_rows = _scored_probability_rows(
        artifacts=loaded_artifacts,
        user_key=user_key,
        candidate_item_ids=candidate_item_ids,
    )
    return ranked_rows[: max(top_k, 0)]


def discover_new_items(
    *,
    user_key: str,
    restaurant_id: int,
    sample_size: int = 5,
    top_k: int = 5,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    artifacts: LoadedModelArtifacts | None = None,
    seed: int | None = None,
) -> list[dict[str, Any]]:
    loaded_artifacts = artifacts or load_saved_model_artifacts_128(
        checkpoint_path=checkpoint_path,
        device=device,
    )
    candidate_item_ids = _candidate_item_ids_for_restaurant(
        artifacts=loaded_artifacts,
        restaurant_id=restaurant_id,
    )
    ranked_rows = _scored_probability_rows(
        artifacts=loaded_artifacts,
        user_key=user_key,
        candidate_item_ids=candidate_item_ids,
    )

    top_item_ids = {row["item_id"] for row in ranked_rows[: max(top_k, 0)]}
    discoverable_rows = [row for row in ranked_rows if row["item_id"] not in top_item_ids]
    if not discoverable_rows:
        return []

    chooser = random.Random(seed)
    sample_count = min(max(sample_size, 0), len(discoverable_rows))
    working_rows = list(discoverable_rows)
    sampled_rows: list[dict[str, Any]] = []

    for _ in range(sample_count):
        total_probability = sum(max(row["probability"], 0.0) for row in working_rows)
        if total_probability <= 0.0:
            chosen_index = chooser.randrange(len(working_rows))
        else:
            threshold = chooser.random() * total_probability
            running_total = 0.0
            chosen_index = len(working_rows) - 1
            for index, row in enumerate(working_rows):
                running_total += max(row["probability"], 0.0)
                if running_total >= threshold:
                    chosen_index = index
                    break
        chosen_row = dict(working_rows.pop(chosen_index))
        sampled_rows.append(chosen_row)

    return sampled_rows
