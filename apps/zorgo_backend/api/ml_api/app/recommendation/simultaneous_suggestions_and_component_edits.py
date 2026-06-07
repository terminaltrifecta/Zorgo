"""Combined item suggestions and positive component edit recommendations."""

from __future__ import annotations

import os
import sys
import threading
import time
from collections import Counter
from functools import lru_cache
from pathlib import Path
from typing import Any, Mapping

try:
    from .component_recs.component_recs_128 import (
        load_saved_model_artifacts_128,
        recommend_component_customizations_128,
    )
    from .component_recs.component_recs_32 import (
        load_saved_model_artifacts_32,
        recommend_component_customizations_32,
    )
    from .component_recs._component_recs_common import (
        clear_component_recs_static_caches,
        customer_user_key,
    )
    from .userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_128,
    )
    from .userspace_embedding_128_dimensions.recommend_saved_model_128 import (
        clear_saved_model_static_caches_128,
        discover_new_items,
        recommend_top_items_128,
    )
    from .userspace_embedding_32_dimensions.run_saved_model_32 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_32,
    )
    from .userspace_embedding_32_dimensions.recommend_saved_model_32 import (
        clear_saved_model_static_caches_32,
        recommend_top_items_32,
    )
    from .userspace_embedding_common import LoadedModelArtifacts, fetch_table_rows
except ImportError:
    ml_api_root = Path(__file__).resolve().parents[2]
    if str(ml_api_root) not in sys.path:
        sys.path.insert(0, str(ml_api_root))
    from app.recommendation.component_recs.component_recs_128 import (
        load_saved_model_artifacts_128,
        recommend_component_customizations_128,
    )
    from app.recommendation.component_recs.component_recs_32 import (
        load_saved_model_artifacts_32,
        recommend_component_customizations_32,
    )
    from app.recommendation.component_recs._component_recs_common import (
        clear_component_recs_static_caches,
        customer_user_key,
    )
    from app.recommendation.userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_128,
    )
    from app.recommendation.userspace_embedding_128_dimensions.recommend_saved_model_128 import (
        clear_saved_model_static_caches_128,
        discover_new_items,
        recommend_top_items_128,
    )
    from app.recommendation.userspace_embedding_32_dimensions.run_saved_model_32 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_32,
    )
    from app.recommendation.userspace_embedding_32_dimensions.recommend_saved_model_32 import (
        clear_saved_model_static_caches_32,
        recommend_top_items_32,
    )
    from app.recommendation.userspace_embedding_common import LoadedModelArtifacts, fetch_table_rows


DEFAULT_ITEM_COUNT = 5
MAX_ITEM_COUNT = 5
DEFAULT_COMPONENT_COUNT = 3
MAX_COMPONENT_COUNT = 3
SUPPORTED_FOODSPACE_DIMS = {32, 128}
CACHE_VERSION_CHECK_INTERVAL_SECONDS = 6 * 60 * 60

_cache_version_lock = threading.Lock()
_last_version_check_by_dim: dict[int, float] = {}
_observed_checkpoint_versions: dict[int, tuple[str, int | None, int | None]] = {}


def resolve_foodspace_dim(value: str | int | None = None) -> int:
    raw_value = value if value is not None else os.environ.get("FOODSPACE_DIM", "32")
    try:
        dim = int(str(raw_value).strip())
    except (TypeError, ValueError) as exc:
        raise ValueError("FOODSPACE_DIM must be either 32 or 128.") from exc

    if dim not in SUPPORTED_FOODSPACE_DIMS:
        raise ValueError("FOODSPACE_DIM must be either 32 or 128.")
    return dim


def _bounded_count(value: int | None, *, default: int, maximum: int) -> int:
    if value is None:
        return default
    return min(max(int(value), 0), maximum)


def _checkpoint_path_for_dim(dim: int) -> Path:
    return DEFAULT_CHECKPOINT_PATH_128 if dim == 128 else DEFAULT_CHECKPOINT_PATH_32


def _checkpoint_version_for_dim(dim: int) -> tuple[str, int | None, int | None]:
    checkpoint_path = _checkpoint_path_for_dim(dim)
    try:
        stat_result = checkpoint_path.stat()
    except OSError:
        return (str(checkpoint_path), None, None)
    try:
        resolved_path = str(checkpoint_path.resolve())
    except OSError:
        resolved_path = str(checkpoint_path)
    return (resolved_path, stat_result.st_mtime_ns, stat_result.st_size)


def _clear_recommendation_caches() -> None:
    _load_artifacts_for_dim.cache_clear()
    clear_saved_model_static_caches_32()
    clear_saved_model_static_caches_128()
    clear_component_recs_static_caches()


def _refresh_caches_if_checkpoint_changed(dim: int) -> dict[str, Any]:
    now = time.monotonic()
    with _cache_version_lock:
        last_checked_at = _last_version_check_by_dim.get(dim)
        if last_checked_at is not None and now - last_checked_at < CACHE_VERSION_CHECK_INTERVAL_SECONDS:
            return {
                "version_checked": False,
                "cache_cleared": False,
                "seconds_until_next_check": round(CACHE_VERSION_CHECK_INTERVAL_SECONDS - (now - last_checked_at)),
            }

        current_version = _checkpoint_version_for_dim(dim)
        previous_version = _observed_checkpoint_versions.get(dim)
        _last_version_check_by_dim[dim] = now
        _observed_checkpoint_versions[dim] = current_version

        if previous_version is not None and previous_version != current_version:
            _clear_recommendation_caches()
            return {
                "version_checked": True,
                "cache_cleared": True,
                "checkpoint_version": current_version,
            }

        return {
            "version_checked": True,
            "cache_cleared": False,
            "checkpoint_version": current_version,
        }


@lru_cache(maxsize=4)
def _load_artifacts_for_dim(dim: int, device: str) -> LoadedModelArtifacts:
    if dim == 128:
        return load_saved_model_artifacts_128(device=device)
    return load_saved_model_artifacts_32(device=device)


def _customer_id_from_user_key(customer_id: int | str) -> int | None:
    user_key = customer_user_key(customer_id)
    if not user_key.startswith("customer:"):
        return None
    try:
        return int(user_key.split(":", 1)[1])
    except (IndexError, TypeError, ValueError):
        return None


def _item_name(artifacts: LoadedModelArtifacts, item_id: int) -> str | None:
    value = artifacts.item_rows.get(item_id, {}).get("name")
    return str(value) if value is not None else None


def _normalize_item_row(
    row: Mapping[str, Any],
    *,
    source: str,
    rank: int,
    artifacts: LoadedModelArtifacts,
) -> dict[str, Any] | None:
    try:
        item_id = int(row["item_id"])
    except (KeyError, TypeError, ValueError):
        return None

    result: dict[str, Any] = {
        "source": source,
        "rank": rank,
        "item_id": item_id,
        "name": row.get("name") or _item_name(artifacts, item_id),
    }
    for key in ("score", "probability", "order_count"):
        if row.get(key) is not None:
            result[key] = row[key]
    return result


def _chunked(values: list[int], size: int) -> list[list[int]]:
    return [values[index : index + size] for index in range(0, len(values), size)]


def most_common_ordered_items(
    *,
    customer_id: int | str,
    location_id: int,
    top_k: int = DEFAULT_ITEM_COUNT,
    exclude_item_ids: set[int] | None = None,
    artifacts: LoadedModelArtifacts,
) -> list[dict[str, Any]]:
    numeric_customer_id = _customer_id_from_user_key(customer_id)
    if numeric_customer_id is None:
        return []

    orders = fetch_table_rows(
        "orders",
        select="order_id",
        filters={
            "customer_id": f"eq.{numeric_customer_id}",
            "location_id": f"eq.{int(location_id)}",
        },
        allow_missing=True,
    )
    order_ids: list[int] = []
    for row in orders:
        try:
            order_ids.append(int(row["order_id"]))
        except (KeyError, TypeError, ValueError):
            continue

    if not order_ids:
        return []

    counts: Counter[int] = Counter()
    for chunk in _chunked(order_ids, 100):
        order_id_filter = ",".join(str(order_id) for order_id in chunk)
        rows = fetch_table_rows(
            "order_items",
            select="item_id,quantity",
            filters={"order_id": f"in.({order_id_filter})"},
            allow_missing=True,
        )
        for row in rows:
            try:
                item_id = int(row["item_id"])
                quantity = int(row.get("quantity") or 1)
            except (KeyError, TypeError, ValueError):
                continue
            if item_id not in artifacts.item_ids:
                continue
            counts[item_id] += max(quantity, 1)

    excluded = exclude_item_ids or set()
    ranked = [
        {
            "item_id": item_id,
            "name": _item_name(artifacts, item_id),
            "order_count": count,
        }
        for item_id, count in counts.most_common()
        if item_id not in excluded
    ]
    return ranked[: max(top_k, 0)]


def _modifications_for_item(
    current_modifications_by_item: Mapping[str, Any] | None,
    item_id: int,
) -> Any:
    if not current_modifications_by_item:
        return {}
    return (
        current_modifications_by_item.get(str(item_id))
        or current_modifications_by_item.get(item_id)  # type: ignore[arg-type]
        or {}
    )


def _component_recommendations_for_item(
    *,
    dim: int,
    artifacts: LoadedModelArtifacts,
    customer_id: int | str,
    location_id: int,
    item_id: int,
    top_k: int,
    current_modifications_by_item: Mapping[str, Any] | None,
) -> list[dict[str, Any]]:
    current_modifications = _modifications_for_item(current_modifications_by_item, item_id)
    if dim == 128:
        return recommend_component_customizations_128(
            customer_id=customer_id,
            location_id=location_id,
            item=item_id,
            current_modifications=current_modifications,
            top_k=top_k,
            artifacts=artifacts,
        )

    return recommend_component_customizations_32(
        customer_id=customer_id,
        location_id=location_id,
        item=item_id,
        current_modifications=current_modifications,
        top_k=top_k,
        artifacts=artifacts,
    )


def simultaneous_suggestions_and_component_edits(
    *,
    customer_id: int | str,
    location_id: int,
    top_k: int = DEFAULT_ITEM_COUNT,
    component_top_k: int = DEFAULT_COMPONENT_COUNT,
    current_modifications_by_item: Mapping[str, Any] | None = None,
    seed: int | None = None,
    include_components: bool = True,
    foodspace_dim: int | str | None = None,
    device: str = "auto",
) -> dict[str, Any]:
    started_at = time.perf_counter()
    timings: dict[str, int] = {}
    dim = resolve_foodspace_dim(foodspace_dim)
    item_count = _bounded_count(top_k, default=DEFAULT_ITEM_COUNT, maximum=MAX_ITEM_COUNT)
    component_count = _bounded_count(
        component_top_k,
        default=DEFAULT_COMPONENT_COUNT,
        maximum=MAX_COMPONENT_COUNT,
    )
    user_key = customer_user_key(customer_id)

    version_check_started_at = time.perf_counter()
    cache_status = _refresh_caches_if_checkpoint_changed(dim)
    timings["version_check_ms"] = round((time.perf_counter() - version_check_started_at) * 1000)

    load_started_at = time.perf_counter()
    artifacts = _load_artifacts_for_dim(dim, device)
    timings["load_artifacts_ms"] = round((time.perf_counter() - load_started_at) * 1000)

    if dim == 128:
        top_started_at = time.perf_counter()
        top_rows = recommend_top_items_128(
            user_key=user_key,
            restaurant_id=location_id,
            top_k=item_count,
            artifacts=artifacts,
        )
        timings["top_items_ms"] = round((time.perf_counter() - top_started_at) * 1000)
        discover_started_at = time.perf_counter()
        discover_rows = discover_new_items(
            user_key=user_key,
            restaurant_id=location_id,
            sample_size=item_count,
            top_k=item_count,
            seed=seed,
            artifacts=artifacts,
        )
        timings["discover_items_ms"] = round((time.perf_counter() - discover_started_at) * 1000)
    else:
        top_started_at = time.perf_counter()
        top_rows = recommend_top_items_32(
            user_key=user_key,
            restaurant_id=location_id,
            top_k=item_count,
            artifacts=artifacts,
        )
        timings["top_items_ms"] = round((time.perf_counter() - top_started_at) * 1000)
        discover_rows = []
        timings["discover_items_ms"] = 0

    top = [
        row
        for rank, raw in enumerate(top_rows, start=1)
        if (row := _normalize_item_row(raw, source="top", rank=rank, artifacts=artifacts))
    ]
    discover = [
        row
        for rank, raw in enumerate(discover_rows, start=1)
        if (row := _normalize_item_row(raw, source="discover", rank=rank, artifacts=artifacts))
    ]

    if include_components:
        used_item_ids = {row["item_id"] for row in top + discover}
        common_started_at = time.perf_counter()
        common_raw = most_common_ordered_items(
            customer_id=customer_id,
            location_id=location_id,
            top_k=DEFAULT_ITEM_COUNT,
            exclude_item_ids=used_item_ids,
            artifacts=artifacts,
        )
        timings["common_items_ms"] = round((time.perf_counter() - common_started_at) * 1000)
        common = [
            row
            for rank, raw in enumerate(common_raw, start=1)
            if (row := _normalize_item_row(raw, source="common", rank=rank, artifacts=artifacts))
        ]

        items: list[dict[str, Any]] = []
        component_started_at = time.perf_counter()
        for row in top + discover + common:
            component_recommendations = _component_recommendations_for_item(
                dim=dim,
                artifacts=artifacts,
                customer_id=customer_id,
                location_id=location_id,
                item_id=row["item_id"],
                top_k=component_count,
                current_modifications_by_item=current_modifications_by_item,
            )
            items.append(
                {
                    **row,
                    "component_recommendations": component_recommendations,
                }
            )
        timings["component_recommendations_ms"] = round((time.perf_counter() - component_started_at) * 1000)
    else:
        common = []
        items = top + discover
        timings["common_items_ms"] = 0
        timings["component_recommendations_ms"] = 0

    timings["total_python_ms"] = round((time.perf_counter() - started_at) * 1000)

    return {
        "status": "success",
        "foodspace_dim": dim,
        "customer_id": customer_id,
        "location_id": location_id,
        "top_k": item_count,
        "component_top_k": component_count,
        "recommendations": {
            "top": top,
            "discover": discover,
            "common": common,
        },
        "items": items,
        "metadata": {
            "limits": {
                "top": item_count,
                "discover": item_count if dim == 128 else 0,
                "common": DEFAULT_ITEM_COUNT if include_components else 0,
                "component_recommendations_per_item": component_count if include_components else 0,
            },
            "response_style": "compact",
            "include_components": include_components,
            "cache": cache_status,
            "timings_ms": timings,
        },
        "error": None,
    }


def safe_simultaneous_suggestions_and_component_edits(**kwargs: Any) -> dict[str, Any]:
    try:
        return simultaneous_suggestions_and_component_edits(**kwargs)
    except Exception as exc:
        return {
            "status": "error",
            "foodspace_dim": kwargs.get("foodspace_dim") or os.environ.get("FOODSPACE_DIM", "32"),
            "customer_id": kwargs.get("customer_id"),
            "location_id": kwargs.get("location_id"),
            "top_k": kwargs.get("top_k", DEFAULT_ITEM_COUNT),
            "component_top_k": kwargs.get("component_top_k", DEFAULT_COMPONENT_COUNT),
            "recommendations": {"top": [], "discover": [], "common": []},
            "items": [],
            "metadata": {"response_style": "compact"},
            "error": str(exc),
        }
