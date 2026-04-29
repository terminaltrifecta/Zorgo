"""128D component customization recommendations."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Mapping

try:
    from ._component_recs_common import (
        build_recommendation_context,
        rank_component_customizations,
        safe_result,
    )
    from ..userspace_embedding_128_dimensions.run_saved_model_128 import DEFAULT_CHECKPOINT_PATH
    from ..userspace_embedding_common import LoadedModelArtifacts, load_trained_model_artifacts
except ImportError:
    ml_api_root = Path(__file__).resolve().parents[3]
    if str(ml_api_root) not in sys.path:
        sys.path.insert(0, str(ml_api_root))
    from app.recommendation.component_recs._component_recs_common import (
        build_recommendation_context,
        rank_component_customizations,
        safe_result,
    )
    from app.recommendation.userspace_embedding_128_dimensions.run_saved_model_128 import DEFAULT_CHECKPOINT_PATH
    from app.recommendation.userspace_embedding_common import LoadedModelArtifacts, load_trained_model_artifacts


def load_saved_model_artifacts_128(
    *,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
) -> LoadedModelArtifacts:
    checkpoint = Path(checkpoint_path) if checkpoint_path else DEFAULT_CHECKPOINT_PATH
    return load_trained_model_artifacts(checkpoint, device=device)


def recommend_component_customizations_128(
    *,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any = None,
    top_k: int = 5,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    artifacts: LoadedModelArtifacts | None = None,
) -> list[dict[str, Any]]:
    loaded_artifacts = artifacts or load_saved_model_artifacts_128(
        checkpoint_path=checkpoint_path,
        device=device,
    )
    context = build_recommendation_context(
        customer_id=customer_id,
        location_id=location_id,
        item=item,
        current_modifications=current_modifications,
        artifacts=loaded_artifacts,
    )
    return rank_component_customizations(
        artifacts=loaded_artifacts,
        context=context,
        top_k=top_k,
        distribution_target=True,
        location_id=location_id,
    )


def safe_recommend_component_customizations_128(
    *,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any = None,
    top_k: int = 5,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
) -> dict[str, Any]:
    return safe_result(
        fn=recommend_component_customizations_128,
        model="128d",
        customer_id=customer_id,
        location_id=location_id,
        item=item,
        current_modifications=current_modifications,
        top_k=top_k,
        checkpoint_path=checkpoint_path,
        device=device,
    )


def _parse_json_arg(raw: str | None) -> Any:
    if not raw:
        return None
    return json.loads(raw)


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Recommend 128D component customizations.")
    parser.add_argument("--customer-id", required=True)
    parser.add_argument("--location-id", required=True, type=int)
    parser.add_argument("--item-id", required=True, type=int)
    parser.add_argument("--current-modifications-json", default="")
    parser.add_argument("--top-k", type=int, default=5)
    parser.add_argument("--device", default="auto")
    parser.add_argument("--checkpoint-path", default=str(DEFAULT_CHECKPOINT_PATH))
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    result = safe_recommend_component_customizations_128(
        customer_id=args.customer_id,
        location_id=args.location_id,
        item=args.item_id,
        current_modifications=_parse_json_arg(args.current_modifications_json),
        top_k=args.top_k,
        checkpoint_path=args.checkpoint_path,
        device=args.device,
    )
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if result["status"] == "success" else 1)
