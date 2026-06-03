"""Shared PyTorch utilities for the 32D and 128D user-space recommenders."""

from __future__ import annotations

import json
import math
import os
import random
import sys
import contextlib
import io
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable, Sequence

try:
    import torch
    import torch.nn.functional as F
    from torch import nn
except ImportError as exc:  # pragma: no cover - dependency presence is environment-specific.
    torch = None
    F = None
    nn = None
    _TORCH_IMPORT_ERROR = exc
else:
    _TORCH_IMPORT_ERROR = None

try:
    from supabase import create_client
    from storage3.types import VectorObject
    from storage3.exceptions import StorageApiError
except ImportError as exc:  # pragma: no cover - dependency presence is environment-specific.
    create_client = None
    VectorObject = None
    StorageApiError = None
    _SUPABASE_VECTOR_IMPORT_ERROR = exc
else:
    _SUPABASE_VECTOR_IMPORT_ERROR = None

try:
    from .fndds_database_creation.create_fndds_table import _request_json, _supabase_config
except ImportError:
    repo_root = Path(__file__).resolve().parents[4]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from apps.zorgo_backend.lib.food_recommendation_service.fndds_database_creation.create_fndds_table import (
        _request_json,
        _supabase_config,
    )


DEFAULT_PAGE_SIZE = 1000
DEFAULT_METADATA_DIM = 256
DEFAULT_DENSITY_COMPONENTS = 4
DEFAULT_RANDOM_SEED = 7
DEFAULT_VECTOR_DISTANCE_METRIC = "cosine"
DEFAULT_VECTOR_DATA_TYPE = "float32"
DEFAULT_VECTOR_BATCH_SIZE = 25
DEFAULT_VECTOR_RETRY_ATTEMPTS = 8
DEFAULT_VECTOR_RETRY_SLEEP_SECONDS = 2.0
ITEM_VECTOR_COLUMN = "item_foodspace_vector"
COMPONENT_VECTOR_COLUMN = "component_foodspace_vector"
TEXT_ITEM_FIELDS = ("name", "description", "status", "status_id", "price", "base_item_id")
TEXT_COMPONENT_FIELDS = ("name", "component_type_id", "serving_weight", "price_per_serving")
TEXT_LOCATION_FIELDS = ("name", "location_name", "theme", "restaurant_type", "description", "address")
TEXT_FRANCHISE_FIELDS = ("name", "description", "theme")
LOCAL_TABLE_SNAPSHOT_DIR_ENV = "FOOD_RECOMMENDATION_TABLE_SNAPSHOT_DIR"
USERSPACE_TRAINING_TABLES = (
    "items",
    "components",
    "base_items",
    "item_components",
    "orders",
    "order_items",
    "order_item_components",
    "locations",
    "franchises",
)


def _require_torch() -> None:
    if torch is None or F is None or nn is None:
        raise ImportError(
            "PyTorch is required for the user-space embedding modules. "
            "Install it with `pip install torch`."
        ) from _TORCH_IMPORT_ERROR


def _require_supabase_vectors() -> None:
    if create_client is None or VectorObject is None:
        raise ImportError(
            "Supabase vector bucket support requires `supabase` and `storage3`. "
            "Install the project dependencies in the active Python environment."
        ) from _SUPABASE_VECTOR_IMPORT_ERROR


def resolve_device(device: str | None = None) -> Any:
    _require_torch()
    requested = (device or "auto").strip().lower()
    if requested == "auto":
        if torch.cuda.is_available():
            return torch.device("cuda")
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return torch.device("mps")
        return torch.device("cpu")
    if requested == "gpu":
        if torch.cuda.is_available():
            requested = "cuda"
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            requested = "mps"
        else:
            raise ValueError("A GPU was requested but neither CUDA nor MPS is available.")
    if requested == "cuda" and not torch.cuda.is_available():
        raise ValueError("CUDA was requested but is not available in this environment.")
    if requested == "mps" and (
        not hasattr(torch.backends, "mps") or not torch.backends.mps.is_available()
    ):
        raise ValueError("MPS was requested but is not available in this environment.")
    return torch.device(requested)


def set_random_seed(seed: int = DEFAULT_RANDOM_SEED) -> None:
    _require_torch()
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


@dataclass(frozen=True)
class InteractionEvent:
    user_key: str
    item_id: int
    quantity: int
    order_id: int | None = None
    order_item_id: int | None = None
    location_id: int | None = None
    created_at: str | None = None
    added_component_ids: tuple[int, ...] = ()
    removed_component_ids: tuple[int, ...] = ()
    candidate_item_ids: tuple[int, ...] = ()


@dataclass
class FoodspaceTrainingData:
    item_ids: list[int]
    component_ids: list[int]
    user_keys: list[str]
    fndds_codes: list[int]
    item_id_to_index: dict[int, int]
    component_id_to_index: dict[int, int]
    user_key_to_index: dict[str, int]
    item_foodspace: Any
    item_metadata: Any
    component_foodspace: Any
    interactions: list[InteractionEvent]
    item_rows: dict[int, dict[str, Any]] = field(default_factory=dict)
    component_rows: dict[int, dict[str, Any]] = field(default_factory=dict)
    component_ids_by_item: dict[int, tuple[int, ...]] = field(default_factory=dict)
    location_rows: dict[int, dict[str, Any]] = field(default_factory=dict)
    franchise_rows: dict[int, dict[str, Any]] = field(default_factory=dict)
    device: Any = None


@dataclass
class LoadedModelArtifacts:
    model: FoodspaceTwoTowerModel
    config: ModelConfig
    device: Any
    checkpoint: dict[str, Any]
    item_ids: list[int]
    component_ids: list[int]
    user_keys: list[str]
    item_rows: dict[int, dict[str, Any]]
    component_rows: dict[int, dict[str, Any]]
    item_foodspace: Any
    item_metadata: Any
    component_foodspace: Any


@dataclass(frozen=True)
class ModelConfig:
    embedding_dim: int
    metadata_dim: int = DEFAULT_METADATA_DIM
    device: str = "auto"
    enable_density: bool = False
    density_components: int = DEFAULT_DENSITY_COMPONENTS
    density_lambda: float = 0.15
    weight_decay: float = 1e-4
    pretrained_weight: float = 1.0
    edit_weight: float = 0.2
    learning_rate: float = 1e-3
    global_learning_rate: float = 5e-4
    online_learning_rate: float = 5e-3
    online_global_learning_rate: float = 1e-4
    recommendation_temperature: float = 1.0


class FoodspaceTwoTowerModel(nn.Module):
    def __init__(
        self,
        *,
        num_users: int,
        num_items: int,
        fndds_dim: int,
        config: ModelConfig,
    ) -> None:
        _require_torch()
        super().__init__()
        self.config = config
        self.embedding_dim = config.embedding_dim
        self.metadata_dim = config.metadata_dim
        self.fndds_dim = fndds_dim
        self.enable_density = config.enable_density
        density_user_dim = max(4, min(16, config.embedding_dim // 4))

        self.W = nn.Parameter(torch.randn(config.embedding_dim, fndds_dim) * 0.01)
        self.M = nn.Parameter(torch.randn(config.embedding_dim, config.metadata_dim) * 0.01)
        self.user_embedding = nn.Embedding(num_users, config.embedding_dim)
        self.user_bias = nn.Embedding(num_users, 1)
        self.item_bias = nn.Embedding(num_items, 1)
        self.item_residual = nn.Embedding(num_items, config.embedding_dim)

        if self.enable_density:
            self.user_density_offset = nn.Embedding(num_users, density_user_dim)
            self.user_density_logits = nn.Embedding(num_users, config.density_components)
            self.density_projection = nn.Parameter(
                torch.randn(config.embedding_dim, density_user_dim) * 0.01
            )
            self.density_means = nn.Parameter(
                torch.randn(config.density_components, config.embedding_dim) * 0.01
            )
            self.density_logvars = nn.Parameter(
                torch.zeros(config.density_components, config.embedding_dim)
            )

    def content_embedding(self, foodspace_tensor: Any, metadata_tensor: Any) -> Any:
        return F.linear(foodspace_tensor, self.W) + F.linear(metadata_tensor, self.M)

    def component_embedding(self, component_foodspace_tensor: Any) -> Any:
        return F.linear(component_foodspace_tensor, self.W)

    def item_embedding(
        self,
        item_indices: Any,
        item_foodspace_tensor: Any,
        item_metadata_tensor: Any,
    ) -> Any:
        return self.content_embedding(item_foodspace_tensor, item_metadata_tensor) + self.item_residual(
            item_indices
        )

    def score_embeddings(self, user_indices: Any, item_indices: Any, item_embeddings: Any) -> Any:
        user_vectors = self.user_embedding(user_indices)
        score = (user_vectors * item_embeddings).sum(dim=-1)
        score = score + self.user_bias(user_indices).squeeze(-1) + self.item_bias(item_indices).squeeze(-1)
        if self.enable_density:
            score = score + (self.config.density_lambda * self.density_log_prob(user_indices, item_embeddings))
        return score

    def density_log_prob(self, user_indices: Any, item_embeddings: Any) -> Any:
        if not self.enable_density:
            return torch.zeros(item_embeddings.shape[0], device=item_embeddings.device)

        user_offsets = self.user_density_offset(user_indices)
        projected_offsets = F.linear(user_offsets, self.density_projection)
        shifted_means = self.density_means.unsqueeze(0) + projected_offsets.unsqueeze(1)
        logvars = self.density_logvars.unsqueeze(0)
        logits = self.user_density_logits(user_indices)

        diff = item_embeddings.unsqueeze(1) - shifted_means
        inv_vars = torch.exp(-logvars)
        quadratic = (diff * diff * inv_vars).sum(dim=-1)
        log_det = logvars.sum(dim=-1)
        component_log_prob = -0.5 * (
            quadratic + log_det + (self.embedding_dim * math.log(2.0 * math.pi))
        )
        mixture_log_weights = torch.log_softmax(logits, dim=-1)
        return torch.logsumexp(mixture_log_weights + component_log_prob, dim=-1)

    def reconstruct_foodspace(self, item_embeddings: Any) -> Any:
        return F.linear(item_embeddings, self.W.t())

    def reconstruct_metadata(self, item_embeddings: Any) -> Any:
        return F.linear(item_embeddings, self.M.t())

    def save_checkpoint(self, path: str | Path, training_data: FoodspaceTrainingData) -> None:
        checkpoint = {
            "config": self.config.__dict__,
            "model_state_dict": self.state_dict(),
            "item_ids": training_data.item_ids,
            "component_ids": training_data.component_ids,
            "user_keys": training_data.user_keys,
            "fndds_codes": training_data.fndds_codes,
        }
        torch.save(checkpoint, str(path))


def recommendation_probabilities(scores: Any, *, temperature: float = 1.0) -> Any:
    _require_torch()
    safe_temperature = max(float(temperature), 1e-3)
    return torch.softmax(scores / safe_temperature, dim=0)


def _table_url(path: str) -> str:
    supabase_url, _ = _supabase_config()
    return f"{supabase_url}/rest/v1/{path.lstrip('/')}"


def _storage_object_url(bucket: str, path: str) -> str:
    supabase_url, _ = _supabase_config()
    bucket_q = urllib.parse.quote(bucket, safe="")
    path_q = urllib.parse.quote(path.lstrip("/"), safe="/")
    return f"{supabase_url}/storage/v1/object/{bucket_q}/{path_q}"


def _storage_bucket_url() -> str:
    supabase_url, _ = _supabase_config()
    return f"{supabase_url}/storage/v1/bucket"


def _local_table_snapshot_dir() -> Path | None:
    raw_path = os.getenv(LOCAL_TABLE_SNAPSHOT_DIR_ENV, "").strip()
    if not raw_path:
        return None
    return Path(raw_path).expanduser()


def _local_table_snapshot_path(table_name: str) -> Path | None:
    snapshot_dir = _local_table_snapshot_dir()
    if snapshot_dir is None:
        return None
    return snapshot_dir / f"{table_name}.json"


def _load_local_table_rows(
    table_name: str,
    *,
    allow_missing: bool,
) -> list[dict[str, Any]]:
    snapshot_path = _local_table_snapshot_path(table_name)
    if snapshot_path is None:
        raise FileNotFoundError("No local snapshot directory configured.")
    if not snapshot_path.exists():
        if allow_missing:
            return []
        raise FileNotFoundError(f"Missing local snapshot for `{table_name}` at {snapshot_path}")
    payload = json.loads(snapshot_path.read_text(encoding="utf-8"))
    if not isinstance(payload, list):
        raise RuntimeError(
            f"Expected list payload in local snapshot for `{table_name}`, got {type(payload)!r}."
        )
    return [row for row in payload if isinstance(row, dict)]


def _coerce_filter_like(reference_value: Any, raw_value: str) -> Any:
    if reference_value is None:
        return raw_value
    if isinstance(reference_value, bool):
        return raw_value.strip().lower() in {"true", "1", "yes"}
    if isinstance(reference_value, int) and not isinstance(reference_value, bool):
        try:
            return int(raw_value)
        except ValueError:
            return raw_value
    if isinstance(reference_value, float):
        try:
            return float(raw_value)
        except ValueError:
            return raw_value
    return raw_value


def _matches_local_filter(row: dict[str, Any], column: str, expression: Any) -> bool:
    if column not in row:
        return False
    row_value = row.get(column)
    if not isinstance(expression, str) or "." not in expression:
        return row_value == expression

    operator, raw_value = expression.split(".", 1)
    normalized_operator = operator.strip().lower()

    if normalized_operator == "in":
        raw_items = raw_value.strip()
        if raw_items.startswith("(") and raw_items.endswith(")"):
            raw_items = raw_items[1:-1]
        candidates = [
            _coerce_filter_like(row_value, item.strip())
            for item in raw_items.split(",")
            if item.strip()
        ]
        return row_value in candidates

    expected_value = _coerce_filter_like(row_value, raw_value)
    if normalized_operator == "eq":
        return row_value == expected_value
    if normalized_operator == "neq":
        return row_value != expected_value
    if normalized_operator == "gt":
        return row_value is not None and row_value > expected_value
    if normalized_operator == "gte":
        return row_value is not None and row_value >= expected_value
    if normalized_operator == "lt":
        return row_value is not None and row_value < expected_value
    if normalized_operator == "lte":
        return row_value is not None and row_value <= expected_value
    raise ValueError(f"Unsupported local filter operator: {operator}")


def _apply_local_filters(
    rows: list[dict[str, Any]],
    filters: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    if not filters:
        return list(rows)
    filtered_rows: list[dict[str, Any]] = []
    for row in rows:
        if all(_matches_local_filter(row, column, expression) for column, expression in filters.items()):
            filtered_rows.append(row)
    return filtered_rows


def _sort_key_for_value(value: Any) -> tuple[int, Any]:
    if value is None:
        return (1, "")
    if isinstance(value, (int, float, str)):
        return (0, value)
    return (0, str(value))


def _apply_local_order(
    rows: list[dict[str, Any]],
    order: str | None,
) -> list[dict[str, Any]]:
    ordered_rows = list(rows)
    if not order:
        return ordered_rows
    clauses = [clause.strip() for clause in order.split(",") if clause.strip()]
    for clause in reversed(clauses):
        field_name, _, direction = clause.partition(".")
        descending = direction.strip().lower() == "desc"
        ordered_rows.sort(
            key=lambda row, current_field=field_name.strip(): _sort_key_for_value(row.get(current_field)),
            reverse=descending,
        )
    return ordered_rows


def _apply_local_select(
    rows: list[dict[str, Any]],
    select: str,
) -> list[dict[str, Any]]:
    if not select or select.strip() == "*":
        return list(rows)
    selected_fields = [field.strip() for field in select.split(",") if field.strip()]
    projected_rows: list[dict[str, Any]] = []
    for row in rows:
        projected_rows.append({field: row.get(field) for field in selected_fields})
    return projected_rows


def fetch_table_rows(
    table_name: str,
    *,
    select: str = "*",
    order: str | None = None,
    filters: dict[str, Any] | None = None,
    page_size: int = DEFAULT_PAGE_SIZE,
    allow_missing: bool = False,
) -> list[dict[str, Any]]:
    if _local_table_snapshot_dir() is not None:
        snapshot_rows = _load_local_table_rows(
            table_name,
            allow_missing=allow_missing,
        )
        filtered_rows = _apply_local_filters(snapshot_rows, filters)
        ordered_rows = _apply_local_order(filtered_rows, order)
        return _apply_local_select(ordered_rows, select)

    _, api_key = _supabase_config()
    rows: list[dict[str, Any]] = []
    offset = 0

    while True:
        query_params: dict[str, Any] = {
            "select": select,
            "limit": page_size,
            "offset": offset,
        }
        if order:
            query_params["order"] = order
        if filters:
            query_params.update(filters)
        query = urllib.parse.urlencode(query_params)
        status, payload = _request_json(
            "GET",
            _table_url(f"{table_name}?{query}"),
            api_key,
            expected_statuses={404} if allow_missing else None,
        )
        if status == 404 and allow_missing:
            return []
        if status != 200:
            raise RuntimeError(f"Expected 200 from `{table_name}`, got {status}.")
        if not isinstance(payload, list):
            raise RuntimeError(f"Expected list response from `{table_name}`, got {type(payload)!r}.")
        rows.extend(payload)
        if len(payload) < page_size:
            break
        offset += page_size
    return rows


def _normalize_sparse_vector(raw_vector: Any) -> dict[int, float]:
    if not isinstance(raw_vector, dict):
        return {}
    normalized: dict[int, float] = {}
    for key, value in raw_vector.items():
        try:
            code = int(key)
            weight = float(value)
        except (TypeError, ValueError):
            continue
        if weight != 0.0:
            normalized[code] = weight
    return normalized


def _flatten_text_fields(row: dict[str, Any], fields: Sequence[str]) -> str:
    parts: list[str] = []
    for field in fields:
        value = row.get(field)
        if value is None:
            continue
        text = str(value).strip()
        if text:
            parts.append(text)
    return " | ".join(parts)


def _stable_bucket_index(token: str, dim: int) -> int:
    return sum((index + 1) * ord(ch) for index, ch in enumerate(token)) % dim


def hashed_text_feature_tensor(
    text: str,
    *,
    dim: int,
    device: Any,
) -> Any:
    _require_torch()
    vector = torch.zeros(dim, dtype=torch.float32, device=device)
    lowered = text.lower()
    tokens = [token for token in "".join(ch if ch.isalnum() else " " for ch in lowered).split() if token]
    if not tokens:
        return vector
    for token in tokens:
        vector[_stable_bucket_index(token, dim)] += 1.0
    norm = torch.linalg.vector_norm(vector)
    if float(norm) > 0.0:
        vector = vector / norm
    return vector


def _build_component_ids_by_item(item_component_rows: Iterable[dict[str, Any]]) -> dict[int, tuple[int, ...]]:
    grouped: dict[int, list[int]] = {}
    for row in item_component_rows:
        try:
            item_id = int(row["item_id"])
            component_id = int(row["component_id"])
        except (KeyError, TypeError, ValueError):
            continue
        grouped.setdefault(item_id, []).append(component_id)
    return {item_id: tuple(sorted(set(component_ids))) for item_id, component_ids in grouped.items()}


def _build_default_component_weights(item_component_rows: Iterable[dict[str, Any]]) -> dict[int, dict[int, float]]:
    weights_by_item: dict[int, dict[int, float]] = {}
    for row in item_component_rows:
        try:
            item_id = int(row["item_id"])
            component_id = int(row["component_id"])
            servings = float(row.get("servings_per_item") or 0.0)
        except (KeyError, TypeError, ValueError):
            continue
        weights_by_item.setdefault(item_id, {})[component_id] = servings
    return weights_by_item


def _build_actual_component_weights(
    order_item_component_rows: Iterable[dict[str, Any]],
) -> dict[int, dict[int, float]]:
    weights_by_order_item: dict[int, dict[int, float]] = {}
    for row in order_item_component_rows:
        try:
            order_item_id = int(row["order_item_id"])
            component_id = int(row["component_id"])
            quantity_servings = float(row.get("quantity_servings") or 0.0)
        except (KeyError, TypeError, ValueError):
            continue
        weights_by_order_item.setdefault(order_item_id, {})[component_id] = quantity_servings
    return weights_by_order_item


def _derive_edit_components(
    default_weights: dict[int, float],
    actual_weights: dict[int, float],
) -> tuple[tuple[int, ...], tuple[int, ...]]:
    added: list[int] = []
    removed: list[int] = []
    component_ids = set(default_weights) | set(actual_weights)
    for component_id in sorted(component_ids):
        default_value = float(default_weights.get(component_id, 0.0))
        actual_value = float(actual_weights.get(component_id, default_value))
        if actual_value > default_value:
            added.append(component_id)
        elif actual_value < default_value:
            removed.append(component_id)
    return tuple(added), tuple(removed)


def _coerce_user_key(order_row: dict[str, Any]) -> str:
    if order_row.get("customer_id") is not None:
        return f"customer:{order_row['customer_id']}"
    if order_row.get("phone_number"):
        return f"phone:{order_row['phone_number']}"
    if order_row.get("location_id") is not None:
        return f"location:{order_row['location_id']}"
    return f"order:{order_row.get('order_id', 'unknown')}"


def _build_candidate_item_ids_by_franchise(
    *,
    item_rows_by_id: dict[int, dict[str, Any]],
    base_item_rows: Iterable[dict[str, Any]],
    fallback_item_ids: Sequence[int],
) -> dict[int, tuple[int, ...]]:
    item_ids_by_base_item: dict[int, list[int]] = {}
    for item_id, row in item_rows_by_id.items():
        try:
            base_item_id = int(row["base_item_id"])
        except (KeyError, TypeError, ValueError):
            continue
        item_ids_by_base_item.setdefault(base_item_id, []).append(item_id)

    base_item_ids_by_franchise: dict[int, list[int]] = {}
    for row in base_item_rows:
        try:
            franchise_id = int(row["franchise_id"])
        except (KeyError, TypeError, ValueError):
            continue

        base_item_value = row.get("base_item_id")
        if base_item_value is None:
            base_item_value = row.get("item_id")
        try:
            base_item_id = int(base_item_value)
        except (TypeError, ValueError):
            continue
        base_item_ids_by_franchise.setdefault(franchise_id, []).append(base_item_id)

    fallback_tuple = tuple(sorted(fallback_item_ids))
    candidate_item_ids_by_franchise: dict[int, tuple[int, ...]] = {}
    for franchise_id, base_item_ids in base_item_ids_by_franchise.items():
        candidate_item_ids = sorted(
            {
                item_id
                for base_item_id in base_item_ids
                for item_id in item_ids_by_base_item.get(base_item_id, [])
            }
        )
        candidate_item_ids_by_franchise[franchise_id] = (
            tuple(candidate_item_ids) if candidate_item_ids else fallback_tuple
        )
    return candidate_item_ids_by_franchise


def prepare_foodspace_training_data(
    *,
    metadata_dim: int = DEFAULT_METADATA_DIM,
    device: str = "auto",
) -> FoodspaceTrainingData:
    _require_torch()
    torch_device = resolve_device(device)

    item_rows = fetch_table_rows("items", order="item_id.asc")
    component_rows = fetch_table_rows("components", order="id.asc")
    base_item_rows = fetch_table_rows("base_items", order="base_item_id.asc", allow_missing=True)
    item_component_rows = fetch_table_rows(
        "item_components",
        select="item_id,component_id,servings_per_item",
        order="item_id.asc,component_id.asc",
        allow_missing=True,
    )
    order_rows = fetch_table_rows("orders", order="order_id.asc", allow_missing=True)
    order_item_rows = fetch_table_rows("order_items", order="order_item_id.asc", allow_missing=True)
    order_item_component_rows = fetch_table_rows(
        "order_item_components",
        order="order_item_id.asc,component_id.asc",
        allow_missing=True,
    )
    location_rows = fetch_table_rows("locations", order="location_id.asc", allow_missing=True)
    franchise_rows = fetch_table_rows("franchises", order="franchise_id.asc", allow_missing=True)

    item_rows_by_id: dict[int, dict[str, Any]] = {}
    component_rows_by_id: dict[int, dict[str, Any]] = {}
    location_rows_by_id: dict[int, dict[str, Any]] = {}
    franchise_rows_by_id: dict[int, dict[str, Any]] = {}

    item_vectors_by_id: dict[int, dict[int, float]] = {}
    component_vectors_by_id: dict[int, dict[int, float]] = {}

    for row in item_rows:
        try:
            item_id = int(row["item_id"])
        except (KeyError, TypeError, ValueError):
            continue
        item_rows_by_id[item_id] = row
        item_vectors_by_id[item_id] = _normalize_sparse_vector(row.get(ITEM_VECTOR_COLUMN))

    for row in component_rows:
        try:
            component_id = int(row["id"])
        except (KeyError, TypeError, ValueError):
            continue
        component_rows_by_id[component_id] = row
        component_vectors_by_id[component_id] = _normalize_sparse_vector(row.get(COMPONENT_VECTOR_COLUMN))

    for row in location_rows:
        try:
            location_rows_by_id[int(row["location_id"])] = row
        except (KeyError, TypeError, ValueError):
            continue

    for row in franchise_rows:
        franchise_id = row.get("franchise_id")
        if franchise_id is None:
            continue
        try:
            franchise_rows_by_id[int(franchise_id)] = row
        except (TypeError, ValueError):
            continue

    fndds_codes = sorted(
        {
            code
            for vector in list(item_vectors_by_id.values()) + list(component_vectors_by_id.values())
            for code in vector
        }
    )
    fndds_index = {code: index for index, code in enumerate(fndds_codes)}

    item_ids = sorted(item_rows_by_id)
    component_ids = sorted(component_rows_by_id)
    item_id_to_index = {item_id: index for index, item_id in enumerate(item_ids)}
    component_id_to_index = {component_id: index for index, component_id in enumerate(component_ids)}

    item_foodspace = torch.zeros((len(item_ids), len(fndds_codes)), dtype=torch.float32, device=torch_device)
    item_metadata = torch.zeros((len(item_ids), metadata_dim), dtype=torch.float32, device=torch_device)
    component_foodspace = torch.zeros(
        (len(component_ids), len(fndds_codes)),
        dtype=torch.float32,
        device=torch_device,
    )

    for item_id in item_ids:
        vector = item_vectors_by_id.get(item_id, {})
        item_index = item_id_to_index[item_id]
        for code, weight in vector.items():
            item_foodspace[item_index, fndds_index[code]] = float(weight)

        row = item_rows_by_id[item_id]
        item_metadata[item_index] = hashed_text_feature_tensor(
            _flatten_text_fields(row, TEXT_ITEM_FIELDS),
            dim=metadata_dim,
            device=torch_device,
        )

    for component_id in component_ids:
        vector = component_vectors_by_id.get(component_id, {})
        component_index = component_id_to_index[component_id]
        for code, weight in vector.items():
            component_foodspace[component_index, fndds_index[code]] = float(weight)

    default_component_weights = _build_default_component_weights(item_component_rows)
    actual_component_weights = _build_actual_component_weights(order_item_component_rows)
    component_ids_by_item = _build_component_ids_by_item(item_component_rows)
    candidate_item_ids_by_franchise = _build_candidate_item_ids_by_franchise(
        item_rows_by_id=item_rows_by_id,
        base_item_rows=base_item_rows,
        fallback_item_ids=item_ids,
    )
    order_rows_by_id: dict[int, dict[str, Any]] = {}
    for row in order_rows:
        try:
            order_rows_by_id[int(row["order_id"])] = row
        except (KeyError, TypeError, ValueError):
            continue

    interactions: list[InteractionEvent] = []
    seen_user_keys: set[str] = set()
    for row in order_item_rows:
        try:
            order_item_id = int(row["order_item_id"])
            order_id = int(row["order_id"])
            item_id = int(row["item_id"])
            quantity = int(row.get("quantity") or 1)
        except (KeyError, TypeError, ValueError):
            continue
        if item_id not in item_id_to_index:
            continue
        order_row = order_rows_by_id.get(order_id, {})
        user_key = _coerce_user_key(order_row or {"order_id": order_id})
        seen_user_keys.add(user_key)
        default_weights = default_component_weights.get(item_id, {})
        actual_weights = actual_component_weights.get(order_item_id, default_weights)
        added_components, removed_components = _derive_edit_components(default_weights, actual_weights)
        candidate_items: tuple[int, ...]
        location_id = None
        franchise_id = None
        if order_row.get("location_id") is not None:
            try:
                location_id = int(order_row["location_id"])
            except (TypeError, ValueError):
                location_id = None
        if location_id is not None:
            location_row = location_rows_by_id.get(location_id, {})
            if location_row.get("franchise_id") is not None:
                try:
                    franchise_id = int(location_row["franchise_id"])
                except (TypeError, ValueError):
                    franchise_id = None
        candidate_items = candidate_item_ids_by_franchise.get(franchise_id, tuple(item_ids))
        if item_id not in candidate_items:
            candidate_items = tuple(sorted({*candidate_items, item_id}))
        interactions.append(
            InteractionEvent(
                user_key=user_key,
                item_id=item_id,
                quantity=max(quantity, 1),
                order_id=order_id,
                order_item_id=order_item_id,
                location_id=location_id,
                created_at=str(order_row.get("created_at")) if order_row.get("created_at") is not None else None,
                added_component_ids=added_components,
                removed_component_ids=removed_components,
                candidate_item_ids=candidate_items,
            )
        )

    user_keys = sorted(seen_user_keys)
    user_key_to_index = {user_key: index for index, user_key in enumerate(user_keys)}
    return FoodspaceTrainingData(
        item_ids=item_ids,
        component_ids=component_ids,
        user_keys=user_keys,
        fndds_codes=fndds_codes,
        item_id_to_index=item_id_to_index,
        component_id_to_index=component_id_to_index,
        user_key_to_index=user_key_to_index,
        item_foodspace=item_foodspace,
        item_metadata=item_metadata,
        component_foodspace=component_foodspace,
        interactions=interactions,
        item_rows=item_rows_by_id,
        component_rows=component_rows_by_id,
        component_ids_by_item=component_ids_by_item,
        location_rows=location_rows_by_id,
        franchise_rows=franchise_rows_by_id,
        device=torch_device,
    )


def create_model(training_data: FoodspaceTrainingData, config: ModelConfig) -> FoodspaceTwoTowerModel:
    _require_torch()
    model = FoodspaceTwoTowerModel(
        num_users=max(len(training_data.user_keys), 1),
        num_items=max(len(training_data.item_ids), 1),
        fndds_dim=max(len(training_data.fndds_codes), 1),
        config=config,
    )
    return model.to(training_data.device)


def pretrain_content_encoder(
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    *,
    epochs: int = 25,
    learning_rate: float | None = None,
) -> list[float]:
    _require_torch()
    optimizer = torch.optim.Adam(
        [model.W, model.M],
        lr=learning_rate or model.config.global_learning_rate,
        weight_decay=model.config.weight_decay,
    )
    history: list[float] = []
    if training_data.item_foodspace.numel() == 0:
        return history

    for _ in range(max(epochs, 0)):
        optimizer.zero_grad()
        item_content = model.content_embedding(training_data.item_foodspace, training_data.item_metadata)
        component_content = model.component_embedding(training_data.component_foodspace)

        item_reconstruction = model.reconstruct_foodspace(item_content)
        component_reconstruction = model.reconstruct_foodspace(component_content)
        metadata_reconstruction = model.reconstruct_metadata(item_content)

        loss = F.mse_loss(item_reconstruction, training_data.item_foodspace)
        if training_data.component_foodspace.shape[0] > 0:
            loss = loss + F.mse_loss(component_reconstruction, training_data.component_foodspace)
        loss = loss + F.mse_loss(metadata_reconstruction, training_data.item_metadata)

        loss.backward()
        optimizer.step()
        history.append(float(loss.detach().cpu().item()))
    return history


def _sample_negative_item_index(
    positive_item_index: int,
    candidate_item_ids: Sequence[int],
    item_id_to_index: dict[int, int],
) -> int:
    candidate_indices = [
        item_id_to_index[item_id]
        for item_id in candidate_item_ids
        if item_id in item_id_to_index and item_id_to_index[item_id] != positive_item_index
    ]
    if not candidate_indices:
        all_indices = [
            item_index
            for item_index in item_id_to_index.values()
            if item_index != positive_item_index
        ]
        if not all_indices:
            return positive_item_index
        return random.choice(all_indices)
    return random.choice(candidate_indices)


def _edit_foodspace_vector(
    base_item_foodspace: Any,
    *,
    added_component_indices: Sequence[int],
    removed_component_indices: Sequence[int],
    component_foodspace: Any,
) -> Any:
    edited = base_item_foodspace.clone()
    for component_index in added_component_indices:
        edited = edited + component_foodspace[component_index]
    for component_index in removed_component_indices:
        edited = edited - component_foodspace[component_index]
    return edited


def _candidate_indices_for_event(
    training_data: FoodspaceTrainingData,
    event: InteractionEvent,
    *,
    positive_item_index: int,
) -> list[int]:
    candidate_indices = [
        training_data.item_id_to_index[candidate_id]
        for candidate_id in event.candidate_item_ids
        if candidate_id in training_data.item_id_to_index
    ]
    if positive_item_index not in candidate_indices:
        candidate_indices.append(positive_item_index)
    return candidate_indices


def _edit_loss_for_event(
    *,
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    event: InteractionEvent,
    user_tensor: Any,
    item_tensor: Any,
    item_index: int,
    positive_score: Any,
) -> Any | None:
    if not (event.added_component_ids or event.removed_component_ids):
        return None

    added_indices = [
        training_data.component_id_to_index[component_id]
        for component_id in event.added_component_ids
        if component_id in training_data.component_id_to_index
    ]
    removed_indices = [
        training_data.component_id_to_index[component_id]
        for component_id in event.removed_component_ids
        if component_id in training_data.component_id_to_index
    ]
    edited_foodspace = _edit_foodspace_vector(
        training_data.item_foodspace[item_index],
        added_component_indices=added_indices,
        removed_component_indices=removed_indices,
        component_foodspace=training_data.component_foodspace,
    ).unsqueeze(0)
    edited_embedding = model.item_embedding(
        item_tensor,
        edited_foodspace,
        training_data.item_metadata[item_tensor],
    )
    edited_score = model.score_embeddings(user_tensor, item_tensor, edited_embedding)
    return -F.logsigmoid(edited_score - positive_score).mean()


def _interaction_loss_for_event(
    *,
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    event: InteractionEvent,
    user_index: int,
    item_index: int,
    objective_name: str,
) -> Any:
    user_tensor = torch.tensor([user_index], dtype=torch.long, device=training_data.device)
    item_tensor = torch.tensor([item_index], dtype=torch.long, device=training_data.device)
    item_embedding = model.item_embedding(
        item_tensor,
        training_data.item_foodspace[item_tensor],
        training_data.item_metadata[item_tensor],
    )
    positive_score = model.score_embeddings(user_tensor, item_tensor, item_embedding)

    if objective_name == "choice":
        candidate_indices = _candidate_indices_for_event(
            training_data,
            event,
            positive_item_index=item_index,
        )
        candidate_tensor = torch.tensor(candidate_indices, dtype=torch.long, device=training_data.device)
        repeated_user_tensor = user_tensor.repeat(candidate_tensor.shape[0])
        candidate_embeddings = model.item_embedding(
            candidate_tensor,
            training_data.item_foodspace[candidate_tensor],
            training_data.item_metadata[candidate_tensor],
        )
        candidate_scores = model.score_embeddings(
            repeated_user_tensor,
            candidate_tensor,
            candidate_embeddings,
        )
        target_position = candidate_indices.index(item_index)
        target_tensor = torch.tensor([target_position], dtype=torch.long, device=training_data.device)
        loss = F.cross_entropy(candidate_scores.unsqueeze(0), target_tensor)
    else:
        negative_index = _sample_negative_item_index(
            item_index,
            event.candidate_item_ids,
            training_data.item_id_to_index,
        )
        negative_tensor = torch.tensor([negative_index], dtype=torch.long, device=training_data.device)
        negative_embedding = model.item_embedding(
            negative_tensor,
            training_data.item_foodspace[negative_tensor],
            training_data.item_metadata[negative_tensor],
        )
        negative_score = model.score_embeddings(user_tensor, negative_tensor, negative_embedding)
        loss = -F.logsigmoid(positive_score - negative_score).mean()

    edit_loss = _edit_loss_for_event(
        model=model,
        training_data=training_data,
        event=event,
        user_tensor=user_tensor,
        item_tensor=item_tensor,
        item_index=item_index,
        positive_score=positive_score,
    )
    if edit_loss is not None:
        loss = loss + (model.config.edit_weight * edit_loss)
    return loss


def train_recommender(
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    *,
    epochs: int = 30,
    objective: str = "bpr",
    learning_rate: float | None = None,
) -> list[float]:
    _require_torch()
    optimizer = torch.optim.Adam(
        model.parameters(),
        lr=learning_rate or model.config.learning_rate,
        weight_decay=model.config.weight_decay,
    )
    history: list[float] = []
    if not training_data.interactions:
        return history

    objective_name = objective.strip().lower()
    if objective_name not in {"bpr", "choice"}:
        raise ValueError("objective must be either `bpr` or `choice`.")

    for _ in range(max(epochs, 0)):
        random.shuffle(training_data.interactions)
        epoch_losses: list[float] = []
        for event in training_data.interactions:
            user_index = training_data.user_key_to_index.get(event.user_key)
            item_index = training_data.item_id_to_index.get(event.item_id)
            if user_index is None or item_index is None:
                continue

            optimizer.zero_grad()
            loss = _interaction_loss_for_event(
                model=model,
                training_data=training_data,
                event=event,
                user_index=user_index,
                item_index=item_index,
                objective_name=objective_name,
            )
            loss.backward()
            optimizer.step()
            epoch_losses.append(float(loss.detach().cpu().item()))

        history.append(sum(epoch_losses) / max(len(epoch_losses), 1))
    return history


def fit_user_density_model(
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    *,
    epochs: int = 15,
    learning_rate: float | None = None,
) -> list[float]:
    _require_torch()
    if not model.enable_density or not training_data.interactions:
        return []

    optimizer = torch.optim.Adam(
        [
            model.user_density_offset.weight,
            model.user_density_logits.weight,
            model.density_projection,
            model.density_means,
            model.density_logvars,
        ],
        lr=learning_rate or model.config.learning_rate,
        weight_decay=model.config.weight_decay,
    )
    history: list[float] = []
    for _ in range(max(epochs, 0)):
        losses: list[float] = []
        random.shuffle(training_data.interactions)
        for event in training_data.interactions:
            user_index = training_data.user_key_to_index.get(event.user_key)
            item_index = training_data.item_id_to_index.get(event.item_id)
            if user_index is None or item_index is None:
                continue
            optimizer.zero_grad()
            user_tensor = torch.tensor([user_index], dtype=torch.long, device=training_data.device)
            item_tensor = torch.tensor([item_index], dtype=torch.long, device=training_data.device)
            item_embedding = model.item_embedding(
                item_tensor,
                training_data.item_foodspace[item_tensor],
                training_data.item_metadata[item_tensor],
            ).detach()
            loss = -model.density_log_prob(user_tensor, item_embedding).mean()
            loss.backward()
            optimizer.step()
            losses.append(float(loss.detach().cpu().item()))
        history.append(sum(losses) / max(len(losses), 1))
    return history


def online_update_from_event(
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    event: InteractionEvent,
    *,
    steps: int = 2,
    update_global_matrices: bool = False,
    objective: str = "bpr",
) -> list[float]:
    _require_torch()
    user_index = training_data.user_key_to_index.get(event.user_key)
    item_index = training_data.item_id_to_index.get(event.item_id)
    if user_index is None or item_index is None:
        return []

    objective_name = objective.strip().lower()
    if objective_name not in {"bpr", "choice"}:
        raise ValueError("objective must be either `bpr` or `choice`.")

    parameter_groups: list[dict[str, Any]] = [
        {
            "params": [
                model.user_embedding.weight,
                model.user_bias.weight,
                model.item_bias.weight,
                model.item_residual.weight,
            ],
            "lr": model.config.online_learning_rate,
        }
    ]
    if update_global_matrices:
        parameter_groups.append(
            {
                "params": [model.W, model.M],
                "lr": model.config.online_global_learning_rate,
            }
        )
    optimizer = torch.optim.Adam(parameter_groups, weight_decay=model.config.weight_decay)
    losses: list[float] = []

    for _ in range(max(steps, 0)):
        optimizer.zero_grad()
        loss = _interaction_loss_for_event(
            model=model,
            training_data=training_data,
            event=event,
            user_index=user_index,
            item_index=item_index,
            objective_name=objective_name,
        )
        loss.backward()
        optimizer.step()
        losses.append(float(loss.detach().cpu().item()))
    return losses


def recommend_items(
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    *,
    user_key: str,
    top_k: int = 10,
    candidate_item_ids: Sequence[int] | None = None,
) -> list[dict[str, Any]]:
    _require_torch()
    user_index = training_data.user_key_to_index.get(user_key)
    if user_index is None:
        raise KeyError(f"Unknown user key: {user_key}")

    candidate_ids = list(candidate_item_ids or training_data.item_ids)
    candidate_indices = [
        training_data.item_id_to_index[item_id]
        for item_id in candidate_ids
        if item_id in training_data.item_id_to_index
    ]
    if not candidate_indices:
        return []

    user_tensor = torch.full(
        (len(candidate_indices),),
        fill_value=user_index,
        dtype=torch.long,
        device=training_data.device,
    )
    item_tensor = torch.tensor(candidate_indices, dtype=torch.long, device=training_data.device)
    item_embeddings = model.item_embedding(
        item_tensor,
        training_data.item_foodspace[item_tensor],
        training_data.item_metadata[item_tensor],
    )
    scores = model.score_embeddings(user_tensor, item_tensor, item_embeddings)

    ranked = sorted(
        (
            {
                "item_id": training_data.item_ids[item_index],
                "score": float(score.item()),
                "name": training_data.item_rows.get(training_data.item_ids[item_index], {}).get("name"),
            }
            for item_index, score in zip(candidate_indices, scores)
        ),
        key=lambda row: row["score"],
        reverse=True,
    )
    return ranked[: max(top_k, 0)]


def recommend_component_edits(
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    *,
    user_key: str,
    item_id: int,
    top_k: int = 5,
) -> dict[str, list[dict[str, Any]]]:
    _require_torch()
    user_index = training_data.user_key_to_index.get(user_key)
    item_index = training_data.item_id_to_index.get(item_id)
    if user_index is None:
        raise KeyError(f"Unknown user key: {user_key}")
    if item_index is None:
        raise KeyError(f"Unknown item id: {item_id}")

    user_tensor = torch.tensor([user_index], dtype=torch.long, device=training_data.device)
    item_tensor = torch.tensor([item_index], dtype=torch.long, device=training_data.device)
    base_embedding = model.item_embedding(
        item_tensor,
        training_data.item_foodspace[item_tensor],
        training_data.item_metadata[item_tensor],
    )
    base_score = model.score_embeddings(user_tensor, item_tensor, base_embedding)

    add_scores: list[dict[str, Any]] = []
    remove_scores: list[dict[str, Any]] = []
    existing_component_ids = set(training_data.component_ids_by_item.get(item_id, ()))

    for component_id in training_data.component_ids:
        component_index = training_data.component_id_to_index[component_id]
        edited_foodspace = training_data.item_foodspace[item_index].clone()
        if component_id in existing_component_ids:
            edited_foodspace = edited_foodspace - training_data.component_foodspace[component_index]
            edited_embedding = model.item_embedding(
                item_tensor,
                edited_foodspace.unsqueeze(0),
                training_data.item_metadata[item_tensor],
            )
            edited_score = model.score_embeddings(user_tensor, item_tensor, edited_embedding)
            remove_scores.append(
                {
                    "component_id": component_id,
                    "name": training_data.component_rows.get(component_id, {}).get("name"),
                    "delta": float((edited_score - base_score).item()),
                }
            )
        else:
            edited_foodspace = edited_foodspace + training_data.component_foodspace[component_index]
            edited_embedding = model.item_embedding(
                item_tensor,
                edited_foodspace.unsqueeze(0),
                training_data.item_metadata[item_tensor],
            )
            edited_score = model.score_embeddings(user_tensor, item_tensor, edited_embedding)
            add_scores.append(
                {
                    "component_id": component_id,
                    "name": training_data.component_rows.get(component_id, {}).get("name"),
                    "delta": float((edited_score - base_score).item()),
                }
            )

    add_scores.sort(key=lambda row: row["delta"], reverse=True)
    remove_scores.sort(key=lambda row: row["delta"], reverse=True)
    return {
        "add": add_scores[: max(top_k, 0)],
        "remove": remove_scores[: max(top_k, 0)],
    }


def serialize_training_summary(
    *,
    config: ModelConfig,
    training_data: FoodspaceTrainingData,
    pretrain_history: Sequence[float],
    training_history: Sequence[float],
    density_history: Sequence[float] | None = None,
) -> dict[str, Any]:
    return {
        "embedding_dim": config.embedding_dim,
        "metadata_dim": config.metadata_dim,
        "device": str(training_data.device),
        "recommendation_temperature": config.recommendation_temperature,
        "item_count": len(training_data.item_ids),
        "component_count": len(training_data.component_ids),
        "user_count": len(training_data.user_keys),
        "interaction_count": len(training_data.interactions),
        "fndds_dimension": len(training_data.fndds_codes),
        "pretrain_loss_history": list(pretrain_history),
        "training_loss_history": list(training_history),
        "density_loss_history": list(density_history or []),
    }


def write_json(path: str | Path, payload: dict[str, Any]) -> None:
    Path(path).write_text(json.dumps(payload, indent=2), encoding="utf-8")


def _normalize_config_dict(config_dict: dict[str, Any], *, device: str) -> ModelConfig:
    normalized = dict(config_dict)
    normalized["device"] = str(resolve_device(device))
    return ModelConfig(**normalized)


def _build_dense_foodspace_tensor(
    *,
    entity_ids: Sequence[int],
    rows_by_id: dict[int, dict[str, Any]],
    vector_column: str,
    fndds_codes: Sequence[int],
    device: Any,
) -> Any:
    _require_torch()
    code_to_index = {code: index for index, code in enumerate(fndds_codes)}
    tensor = torch.zeros(
        (len(entity_ids), len(fndds_codes)),
        dtype=torch.float32,
        device=device,
    )
    for row_index, entity_id in enumerate(entity_ids):
        row = rows_by_id.get(entity_id, {})
        for code, weight in _normalize_sparse_vector(row.get(vector_column)).items():
            basis_index = code_to_index.get(code)
            if basis_index is None:
                continue
            tensor[row_index, basis_index] = float(weight)
    return tensor


def load_trained_model_artifacts(
    checkpoint_path: str | Path,
    *,
    device: str = "auto",
) -> LoadedModelArtifacts:
    _require_torch()
    target_device = resolve_device(device)
    checkpoint = torch.load(str(checkpoint_path), map_location=target_device)
    config = _normalize_config_dict(dict(checkpoint["config"]), device=str(target_device))

    live_data = prepare_foodspace_training_data(
        metadata_dim=config.metadata_dim,
        device=str(target_device),
    )

    item_ids = [int(item_id) for item_id in checkpoint.get("item_ids", []) if int(item_id) in live_data.item_rows]
    component_ids = [
        int(component_id)
        for component_id in checkpoint.get("component_ids", [])
        if int(component_id) in live_data.component_rows
    ]
    user_keys = [str(user_key) for user_key in checkpoint.get("user_keys", [])]
    fndds_codes = [int(code) for code in checkpoint.get("fndds_codes", [])]

    item_foodspace = _build_dense_foodspace_tensor(
        entity_ids=item_ids,
        rows_by_id=live_data.item_rows,
        vector_column=ITEM_VECTOR_COLUMN,
        fndds_codes=fndds_codes,
        device=target_device,
    )
    component_foodspace = _build_dense_foodspace_tensor(
        entity_ids=component_ids,
        rows_by_id=live_data.component_rows,
        vector_column=COMPONENT_VECTOR_COLUMN,
        fndds_codes=fndds_codes,
        device=target_device,
    )

    item_metadata = torch.zeros(
        (len(item_ids), config.metadata_dim),
        dtype=torch.float32,
        device=target_device,
    )
    for row_index, item_id in enumerate(item_ids):
        source_index = live_data.item_id_to_index[item_id]
        item_metadata[row_index] = live_data.item_metadata[source_index]

    model = FoodspaceTwoTowerModel(
        num_users=max(len(user_keys), 1),
        num_items=max(len(item_ids), 1),
        fndds_dim=max(len(fndds_codes), 1),
        config=config,
    ).to(target_device)
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    return LoadedModelArtifacts(
        model=model,
        config=config,
        device=target_device,
        checkpoint=checkpoint,
        item_ids=item_ids,
        component_ids=component_ids,
        user_keys=user_keys,
        item_rows={item_id: live_data.item_rows[item_id] for item_id in item_ids},
        component_rows={component_id: live_data.component_rows[component_id] for component_id in component_ids},
        item_foodspace=item_foodspace,
        item_metadata=item_metadata,
        component_foodspace=component_foodspace,
    )


def _tensor_to_vector_rows(
    *,
    entity_ids: Sequence[int] | Sequence[str],
    tensor: Any,
    label_key: str,
    extra_rows: dict[Any, dict[str, Any]] | None = None,
    extra_vector_fields: dict[Any, dict[str, list[float]]] | None = None,
) -> dict[str, dict[str, Any]]:
    rows: dict[str, dict[str, Any]] = {}
    cpu_tensor = tensor.detach().cpu()
    for row_index, entity_id in enumerate(entity_ids):
        payload: dict[str, Any] = {
            label_key: entity_id,
            "embedding": [float(value) for value in cpu_tensor[row_index].tolist()],
        }
        if extra_rows and entity_id in extra_rows:
            row = extra_rows[entity_id]
            if row.get("name") is not None:
                payload["name"] = row.get("name")
        if extra_vector_fields and entity_id in extra_vector_fields:
            payload.update(extra_vector_fields[entity_id])
        rows[str(entity_id)] = payload
    return rows


def build_latent_vector_payloads(
    artifacts: LoadedModelArtifacts,
) -> dict[str, dict[str, Any]]:
    _require_torch()
    with torch.no_grad():
        item_indices = torch.arange(len(artifacts.item_ids), dtype=torch.long, device=artifacts.device)
        component_indices = torch.arange(
            len(artifacts.component_ids),
            dtype=torch.long,
            device=artifacts.device,
        )
        item_embeddings = artifacts.model.item_embedding(
            item_indices,
            artifacts.item_foodspace,
            artifacts.item_metadata,
        )
        component_embeddings = artifacts.model.component_embedding(artifacts.component_foodspace)
        user_embeddings = artifacts.model.user_embedding.weight.detach()

        user_extra_fields: dict[str, dict[str, list[float]]] = {}
        if artifacts.model.enable_density:
            density_offsets = artifacts.model.user_density_offset.weight.detach().cpu()
            density_logits = artifacts.model.user_density_logits.weight.detach().cpu()
            for row_index, user_key in enumerate(artifacts.user_keys):
                user_extra_fields[user_key] = {
                    "density_offset": [float(value) for value in density_offsets[row_index].tolist()],
                    "density_logits": [float(value) for value in density_logits[row_index].tolist()],
                }

    return {
        "items": {
            "entity_type": "item",
            "embedding_dim": artifacts.config.embedding_dim,
            "count": len(artifacts.item_ids),
            "vectors_by_item_id": _tensor_to_vector_rows(
                entity_ids=artifacts.item_ids,
                tensor=item_embeddings,
                label_key="item_id",
                extra_rows=artifacts.item_rows,
            ),
        },
        "components": {
            "entity_type": "component",
            "embedding_dim": artifacts.config.embedding_dim,
            "count": len(artifacts.component_ids),
            "vectors_by_component_id": _tensor_to_vector_rows(
                entity_ids=artifacts.component_ids,
                tensor=component_embeddings,
                label_key="component_id",
                extra_rows=artifacts.component_rows,
            ),
        },
        "users": {
            "entity_type": "user",
            "embedding_dim": artifacts.config.embedding_dim,
            "count": len(artifacts.user_keys),
            "vectors_by_user_key": _tensor_to_vector_rows(
                entity_ids=artifacts.user_keys,
                tensor=user_embeddings,
                label_key="user_key",
                extra_vector_fields=user_extra_fields,
            ),
        },
    }


def upload_json_to_storage(bucket: str, path: str, payload: dict[str, Any]) -> None:
    _, api_key = _supabase_config()
    body = json.dumps(payload, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    _request_json(
        "POST",
        _storage_object_url(bucket, path),
        api_key,
        body=body,
        extra_headers={
            "Content-Type": "application/json",
            "x-upsert": "true",
        },
    )


def ensure_storage_bucket(bucket: str, *, public: bool = False) -> None:
    _, api_key = _supabase_config()
    status, payload = _request_json("GET", _storage_bucket_url(), api_key)
    if status != 200 or not isinstance(payload, list):
        raise RuntimeError(f"Expected bucket list from storage API, got status={status}.")
    existing_bucket_ids = {str(row.get("id", "")) for row in payload if isinstance(row, dict)}
    if bucket in existing_bucket_ids:
        return

    create_body = json.dumps(
        {
            "id": bucket,
            "name": bucket,
            "public": bool(public),
        },
        separators=(",", ":"),
        ensure_ascii=True,
    ).encode("utf-8")
    create_status, _ = _request_json(
        "POST",
        _storage_bucket_url(),
        api_key,
        body=create_body,
        extra_headers={"Content-Type": "application/json"},
        expected_statuses={200, 400},
    )
    if create_status not in {200, 400}:
        raise RuntimeError(f"Failed to create storage bucket `{bucket}`; got status={create_status}.")


def upload_latent_vector_payloads(
    *,
    bucket: str,
    payloads: dict[str, dict[str, Any]],
    storage_prefix: str = "current",
) -> dict[str, str]:
    ensure_storage_bucket(bucket)
    prefix = storage_prefix.strip("/") or "current"
    uploaded_paths: dict[str, str] = {}
    object_names = {
        "items": "item_latent_vectors.json",
        "components": "component_latent_vectors.json",
        "users": "user_latent_vectors.json",
    }
    for entity_name, object_name in object_names.items():
        payload = payloads[entity_name]
        storage_path = f"{prefix}/{object_name}"
        upload_json_to_storage(bucket, storage_path, payload)
        uploaded_paths[entity_name] = storage_path
    return uploaded_paths


def _create_supabase_vector_client() -> Any:
    _require_supabase_vectors()
    supabase_url, api_key = _supabase_config()
    with (
        contextlib.redirect_stdout(io.StringIO()),
        contextlib.redirect_stderr(io.StringIO()),
    ):
        client = create_client(supabase_url, api_key)
        return client.storage.vectors()


def _chunked(sequence: Sequence[Any], size: int) -> Iterable[Sequence[Any]]:
    for start in range(0, len(sequence), size):
        yield sequence[start : start + size]


def _payload_rows_to_vector_objects(
    *,
    entity_name: str,
    rows_by_key: dict[str, dict[str, Any]],
) -> list[Any]:
    _require_supabase_vectors()
    objects: list[Any] = []
    key_prefix = {
        "items": "item",
        "components": "component",
        "users": "user",
    }[entity_name]
    for entity_key, payload_row in rows_by_key.items():
        embedding = payload_row.get("embedding")
        if not isinstance(embedding, list) or not embedding:
            continue
        dense_embedding = [float(value) for value in embedding]
        if not any(abs(value) > 1e-12 for value in dense_embedding):
            continue
        objects.append(
            VectorObject(
                key=f"{key_prefix}:{entity_key}",
                data={DEFAULT_VECTOR_DATA_TYPE: dense_embedding},
            )
        )
    return objects


def build_vector_index_name(*, bucket: str, entity_name: str) -> str:
    sanitized_bucket = "".join(character if character.isalnum() or character in ("-", "_") else "-" for character in bucket)
    sanitized_bucket = sanitized_bucket.strip("-_") or "bucket"
    return f"{sanitized_bucket}-{entity_name}"


def ensure_vector_bucket(bucket: str) -> Any:
    vectors_client = _create_supabase_vector_client()
    existing = vectors_client.get_bucket(bucket)
    if existing is None:
        vectors_client.create_bucket(bucket)
    return vectors_client.from_(bucket)


def ensure_vector_index(
    *,
    bucket_scope: Any,
    index_name: str,
    dimension: int,
    distance_metric: str = DEFAULT_VECTOR_DISTANCE_METRIC,
    data_type: str = DEFAULT_VECTOR_DATA_TYPE,
) -> Any:
    existing = bucket_scope.get_index(index_name)
    if existing is None:
        try:
            bucket_scope.create_index(
                index_name=index_name,
                dimension=dimension,
                distance_metric=distance_metric,
                data_type=data_type,
            )
        except Exception as exc:
            if StorageApiError is not None and isinstance(exc, StorageApiError):
                if "already exists" not in str(exc).lower():
                    raise
            else:
                raise
        existing = _wait_for_vector_index(
            bucket_scope=bucket_scope,
            index_name=index_name,
        )
        if existing is None:
            return bucket_scope.index(index_name)
    current_index = existing.index
    if int(current_index.dimension) != int(dimension):
        raise ValueError(
            f"Vector index `{index_name}` has dimension {current_index.dimension}, expected {dimension}."
        )
    if str(current_index.distance_metric) != distance_metric:
        raise ValueError(
            f"Vector index `{index_name}` uses distance metric {current_index.distance_metric!r}, "
            f"expected {distance_metric!r}."
        )
    if str(current_index.data_type) != data_type:
        raise ValueError(
            f"Vector index `{index_name}` uses data type {current_index.data_type!r}, expected {data_type!r}."
        )
    return bucket_scope.index(index_name)


def _is_retryable_vector_error(exc: Exception) -> bool:
    message = str(exc).lower()
    return any(token in message for token in ("not found", "internal server error", "statuscode': 500"))


def _wait_for_vector_index(
    *,
    bucket_scope: Any,
    index_name: str,
    attempts: int = DEFAULT_VECTOR_RETRY_ATTEMPTS,
    sleep_seconds: float = DEFAULT_VECTOR_RETRY_SLEEP_SECONDS,
) -> Any:
    for attempt in range(max(attempts, 1)):
        existing = bucket_scope.get_index(index_name)
        if existing is not None:
            return existing
        if attempt + 1 < attempts:
            time.sleep(sleep_seconds)
    return None


def _retry_vector_operation(
    operation: Any,
    *,
    attempts: int = DEFAULT_VECTOR_RETRY_ATTEMPTS,
    sleep_seconds: float = DEFAULT_VECTOR_RETRY_SLEEP_SECONDS,
    retry_on_not_found: bool = False,
) -> Any:
    last_exc: Exception | None = None
    for attempt in range(max(attempts, 1)):
        try:
            return operation()
        except Exception as exc:
            message = str(exc).lower()
            if retry_on_not_found and "not found" in message:
                last_exc = exc
            elif _is_retryable_vector_error(exc):
                last_exc = exc
            else:
                raise
            if attempt + 1 < attempts:
                time.sleep(sleep_seconds)
    if last_exc is not None:
        raise last_exc
    return None


def _list_all_vector_keys(index_scope: Any) -> list[str]:
    keys: list[str] = []
    next_token: str | None = None
    while True:
        try:
            response = _retry_vector_operation(
                lambda: index_scope.list(
                    max_results=DEFAULT_VECTOR_BATCH_SIZE,
                    next_token=next_token,
                    return_data=False,
                    return_metadata=False,
                ),
                retry_on_not_found=True,
            )
        except Exception as exc:
            if "not found" in str(exc).lower():
                return keys
            raise
        keys.extend(str(vector.key) for vector in response.vectors)
        next_token = response.nextToken
        if not next_token:
            break
    return keys


def sync_vector_index(
    *,
    index_scope: Any,
    vectors: Sequence[Any],
) -> dict[str, int]:
    desired_keys = {str(vector.key) for vector in vectors}
    existing_keys = set(_list_all_vector_keys(index_scope))
    stale_keys = sorted(existing_keys - desired_keys)

    vector_list = list(vectors)
    for chunk in _chunked(vector_list, DEFAULT_VECTOR_BATCH_SIZE):
        if chunk:
            _retry_vector_operation(lambda: index_scope.put(list(chunk)), retry_on_not_found=True)

    for chunk in _chunked(stale_keys, DEFAULT_VECTOR_BATCH_SIZE):
        if chunk:
            _retry_vector_operation(lambda: index_scope.delete(list(chunk)), retry_on_not_found=True)

    return {
        "upserted_count": len(vector_list),
        "deleted_count": len(stale_keys),
    }


def upload_latent_vectors_to_vector_bucket(
    *,
    bucket: str,
    payloads: dict[str, dict[str, Any]],
) -> dict[str, dict[str, Any]]:
    bucket_scope = ensure_vector_bucket(bucket)
    results: dict[str, dict[str, Any]] = {}
    row_maps = {
        "items": payloads["items"]["vectors_by_item_id"],
        "components": payloads["components"]["vectors_by_component_id"],
        "users": payloads["users"]["vectors_by_user_key"],
    }

    for entity_name, rows_by_key in row_maps.items():
        embedding_dim = int(payloads[entity_name]["embedding_dim"])
        index_name = build_vector_index_name(bucket=bucket, entity_name=entity_name)
        index_scope = ensure_vector_index(
            bucket_scope=bucket_scope,
            index_name=index_name,
            dimension=embedding_dim,
        )
        vectors = _payload_rows_to_vector_objects(entity_name=entity_name, rows_by_key=rows_by_key)
        sync_summary = sync_vector_index(index_scope=index_scope, vectors=vectors)
        results[entity_name] = {
            "index_name": index_name,
            "embedding_dim": embedding_dim,
            "skipped_count": max(len(rows_by_key) - len(vectors), 0),
            **sync_summary,
        }
    return results
