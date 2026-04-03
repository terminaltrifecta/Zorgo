"""Shared helpers for automatic user/item embedding updates."""

from __future__ import annotations

import contextlib
import fcntl
import json
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Sequence

try:
    import torch
    import torch.nn.functional as F
except ImportError as exc:  # pragma: no cover - dependency presence is environment-specific.
    raise ImportError(
        "PyTorch is required for automatic embedding update scripts. Install it with `pip install torch`."
    ) from exc

try:
    from .userspace_embedding_common import (
        COMPONENT_VECTOR_COLUMN,
        ITEM_VECTOR_COLUMN,
        FoodspaceTrainingData,
        FoodspaceTwoTowerModel,
        InteractionEvent,
        LoadedModelArtifacts,
        ModelConfig,
        _build_dense_foodspace_tensor,
        _normalize_config_dict,
        _payload_rows_to_vector_objects,
        build_latent_vector_payloads,
        build_vector_index_name,
        ensure_storage_bucket,
        ensure_vector_bucket,
        ensure_vector_index,
        online_update_from_event,
        prepare_foodspace_training_data,
        resolve_device,
        sync_vector_index,
        upload_json_to_storage,
        write_json,
    )
except ImportError:
    from apps.zorgo_backend.lib.food_recommendation_service.userspace_embedding_common import (
        COMPONENT_VECTOR_COLUMN,
        ITEM_VECTOR_COLUMN,
        FoodspaceTrainingData,
        FoodspaceTwoTowerModel,
        InteractionEvent,
        LoadedModelArtifacts,
        ModelConfig,
        _build_dense_foodspace_tensor,
        _normalize_config_dict,
        _payload_rows_to_vector_objects,
        build_latent_vector_payloads,
        build_vector_index_name,
        ensure_storage_bucket,
        ensure_vector_bucket,
        ensure_vector_index,
        online_update_from_event,
        prepare_foodspace_training_data,
        resolve_device,
        sync_vector_index,
        upload_json_to_storage,
        write_json,
    )


@dataclass
class RuntimeEmbeddingState:
    model: FoodspaceTwoTowerModel
    training_data: FoodspaceTrainingData
    checkpoint: dict[str, Any]
    config: ModelConfig
    device: Any


@contextlib.contextmanager
def checkpoint_lock(lock_path: str | Path):
    """Serialize checkpoint mutations across updater processes."""

    target = Path(lock_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("a+", encoding="utf-8") as handle:
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def _load_state_file(state_path: str | Path, *, default_payload: dict[str, Any]) -> dict[str, Any]:
    target = Path(state_path)
    if not target.exists():
        return dict(default_payload)
    try:
        payload = json.loads(target.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return dict(default_payload)
    if not isinstance(payload, dict):
        return dict(default_payload)
    merged = dict(default_payload)
    merged.update(payload)
    return merged


def _save_state_file(state_path: str | Path, payload: dict[str, Any]) -> None:
    target = Path(state_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    write_json(target, payload)


def _runtime_item_ids(
    checkpoint_item_ids: Sequence[int],
    live_item_ids: Sequence[int],
) -> list[int]:
    return sorted(set(int(item_id) for item_id in checkpoint_item_ids) | set(int(item_id) for item_id in live_item_ids))


def _runtime_component_ids(
    checkpoint_component_ids: Sequence[int],
    live_component_ids: Sequence[int],
) -> list[int]:
    return sorted(
        set(int(component_id) for component_id in checkpoint_component_ids)
        | set(int(component_id) for component_id in live_component_ids)
    )


def _runtime_user_keys(
    checkpoint_user_keys: Sequence[str],
    live_user_keys: Sequence[str],
) -> list[str]:
    return sorted({str(user_key) for user_key in checkpoint_user_keys} | {str(user_key) for user_key in live_user_keys})


def _copy_mapped_embedding_rows(
    destination: Any,
    source: Any,
    *,
    old_keys: Sequence[Any],
    new_keys: Sequence[Any],
    fill_value: Any | None = None,
) -> None:
    old_index_by_key = {key: index for index, key in enumerate(old_keys)}
    copied_rows: list[int] = []
    with torch.no_grad():
        if fill_value is not None:
            for row_index in range(destination.shape[0]):
                destination[row_index].copy_(fill_value)
        else:
            destination.zero_()
        for new_index, key in enumerate(new_keys):
            old_index = old_index_by_key.get(key)
            if old_index is None or old_index >= source.shape[0]:
                continue
            destination[new_index].copy_(source[old_index])
            copied_rows.append(new_index)


def _mean_row_or_zeros(weight: Any) -> Any:
    if weight.shape[0] == 0:
        return torch.zeros(weight.shape[1:], dtype=weight.dtype, device=weight.device)
    return weight.mean(dim=0)


def load_runtime_embedding_state(
    *,
    checkpoint_path: str | Path,
    device: str = "auto",
) -> RuntimeEmbeddingState:
    target_device = resolve_device(device)
    checkpoint = torch.load(str(checkpoint_path), map_location=target_device)
    config = _normalize_config_dict(dict(checkpoint["config"]), device=str(target_device))

    live_data = prepare_foodspace_training_data(
        metadata_dim=config.metadata_dim,
        device=str(target_device),
    )

    checkpoint_item_ids = [
        int(item_id)
        for item_id in checkpoint.get("item_ids", [])
        if int(item_id) in live_data.item_rows
    ]
    checkpoint_component_ids = [
        int(component_id)
        for component_id in checkpoint.get("component_ids", [])
        if int(component_id) in live_data.component_rows
    ]
    checkpoint_user_keys = [str(user_key) for user_key in checkpoint.get("user_keys", [])]
    checkpoint_fndds_codes = [int(code) for code in checkpoint.get("fndds_codes", [])]

    runtime_item_ids = _runtime_item_ids(checkpoint_item_ids, live_data.item_ids)
    runtime_component_ids = _runtime_component_ids(checkpoint_component_ids, live_data.component_ids)
    runtime_user_keys = _runtime_user_keys(checkpoint_user_keys, live_data.user_keys)

    item_foodspace = _build_dense_foodspace_tensor(
        entity_ids=runtime_item_ids,
        rows_by_id=live_data.item_rows,
        vector_column=ITEM_VECTOR_COLUMN,
        fndds_codes=checkpoint_fndds_codes,
        device=target_device,
    )
    component_foodspace = _build_dense_foodspace_tensor(
        entity_ids=runtime_component_ids,
        rows_by_id=live_data.component_rows,
        vector_column=COMPONENT_VECTOR_COLUMN,
        fndds_codes=checkpoint_fndds_codes,
        device=target_device,
    )

    item_metadata = torch.zeros(
        (len(runtime_item_ids), config.metadata_dim),
        dtype=torch.float32,
        device=target_device,
    )
    for row_index, item_id in enumerate(runtime_item_ids):
        live_item_index = live_data.item_id_to_index.get(item_id)
        if live_item_index is None:
            continue
        item_metadata[row_index] = live_data.item_metadata[live_item_index]

    item_id_to_index = {item_id: index for index, item_id in enumerate(runtime_item_ids)}
    component_id_to_index = {component_id: index for index, component_id in enumerate(runtime_component_ids)}
    user_key_to_index = {user_key: index for index, user_key in enumerate(runtime_user_keys)}
    runtime_item_id_set = set(runtime_item_ids)
    runtime_component_id_set = set(runtime_component_ids)

    runtime_interactions: list[InteractionEvent] = []
    for event in live_data.interactions:
        if event.item_id not in runtime_item_id_set:
            continue
        candidate_item_ids = tuple(
            candidate_item_id
            for candidate_item_id in event.candidate_item_ids
            if candidate_item_id in runtime_item_id_set
        )
        if not candidate_item_ids:
            candidate_item_ids = tuple(runtime_item_ids)
        runtime_interactions.append(
            InteractionEvent(
                user_key=event.user_key,
                item_id=event.item_id,
                quantity=event.quantity,
                order_id=event.order_id,
                order_item_id=event.order_item_id,
                location_id=event.location_id,
                created_at=event.created_at,
                added_component_ids=tuple(
                    component_id
                    for component_id in event.added_component_ids
                    if component_id in runtime_component_id_set
                ),
                removed_component_ids=tuple(
                    component_id
                    for component_id in event.removed_component_ids
                    if component_id in runtime_component_id_set
                ),
                candidate_item_ids=candidate_item_ids,
            )
        )

    component_ids_by_item = {
        item_id: tuple(
            component_id
            for component_id in component_ids
            if component_id in runtime_component_id_set
        )
        for item_id, component_ids in live_data.component_ids_by_item.items()
        if item_id in runtime_item_id_set
    }

    runtime_training_data = FoodspaceTrainingData(
        item_ids=runtime_item_ids,
        component_ids=runtime_component_ids,
        user_keys=runtime_user_keys,
        fndds_codes=checkpoint_fndds_codes,
        item_id_to_index=item_id_to_index,
        component_id_to_index=component_id_to_index,
        user_key_to_index=user_key_to_index,
        item_foodspace=item_foodspace,
        item_metadata=item_metadata,
        component_foodspace=component_foodspace,
        interactions=runtime_interactions,
        item_rows={item_id: live_data.item_rows[item_id] for item_id in runtime_item_ids},
        component_rows={component_id: live_data.component_rows[component_id] for component_id in runtime_component_ids},
        component_ids_by_item=component_ids_by_item,
        location_rows=dict(live_data.location_rows),
        franchise_rows=dict(live_data.franchise_rows),
        device=target_device,
    )

    model = FoodspaceTwoTowerModel(
        num_users=max(len(runtime_user_keys), 1),
        num_items=max(len(runtime_item_ids), 1),
        fndds_dim=max(len(checkpoint_fndds_codes), 1),
        config=config,
    ).to(target_device)

    old_state = checkpoint["model_state_dict"]
    old_item_ids = checkpoint_item_ids
    old_user_keys = checkpoint_user_keys

    with torch.no_grad():
        model.W.copy_(old_state["W"])
        model.M.copy_(old_state["M"])

        user_fill = _mean_row_or_zeros(old_state["user_embedding.weight"])
        _copy_mapped_embedding_rows(
            model.user_embedding.weight,
            old_state["user_embedding.weight"],
            old_keys=old_user_keys,
            new_keys=runtime_user_keys,
            fill_value=user_fill,
        )
        zero_user_bias = torch.zeros_like(model.user_bias.weight[0])
        _copy_mapped_embedding_rows(
            model.user_bias.weight,
            old_state["user_bias.weight"],
            old_keys=old_user_keys,
            new_keys=runtime_user_keys,
            fill_value=zero_user_bias,
        )

        zero_item_bias = torch.zeros_like(model.item_bias.weight[0])
        zero_item_residual = torch.zeros_like(model.item_residual.weight[0])
        _copy_mapped_embedding_rows(
            model.item_bias.weight,
            old_state["item_bias.weight"],
            old_keys=old_item_ids,
            new_keys=runtime_item_ids,
            fill_value=zero_item_bias,
        )
        _copy_mapped_embedding_rows(
            model.item_residual.weight,
            old_state["item_residual.weight"],
            old_keys=old_item_ids,
            new_keys=runtime_item_ids,
            fill_value=zero_item_residual,
        )

        if model.enable_density:
            model.density_projection.copy_(old_state["density_projection"])
            model.density_means.copy_(old_state["density_means"])
            model.density_logvars.copy_(old_state["density_logvars"])

            zero_density_offset = torch.zeros_like(model.user_density_offset.weight[0])
            zero_density_logits = torch.zeros_like(model.user_density_logits.weight[0])
            _copy_mapped_embedding_rows(
                model.user_density_offset.weight,
                old_state["user_density_offset.weight"],
                old_keys=old_user_keys,
                new_keys=runtime_user_keys,
                fill_value=zero_density_offset,
            )
            _copy_mapped_embedding_rows(
                model.user_density_logits.weight,
                old_state["user_density_logits.weight"],
                old_keys=old_user_keys,
                new_keys=runtime_user_keys,
                fill_value=zero_density_logits,
            )

    model.eval()
    return RuntimeEmbeddingState(
        model=model,
        training_data=runtime_training_data,
        checkpoint=checkpoint,
        config=config,
        device=target_device,
    )


def _runtime_loaded_artifacts(runtime_state: RuntimeEmbeddingState) -> LoadedModelArtifacts:
    training_data = runtime_state.training_data
    return LoadedModelArtifacts(
        model=runtime_state.model,
        config=runtime_state.config,
        device=runtime_state.device,
        checkpoint=runtime_state.checkpoint,
        item_ids=training_data.item_ids,
        component_ids=training_data.component_ids,
        user_keys=training_data.user_keys,
        item_rows=training_data.item_rows,
        component_rows=training_data.component_rows,
        item_foodspace=training_data.item_foodspace,
        item_metadata=training_data.item_metadata,
        component_foodspace=training_data.component_foodspace,
    )


def publish_entity_payload(
    *,
    runtime_state: RuntimeEmbeddingState,
    entity_name: str,
    bucket: str,
    local_output_path: str | Path,
    storage_prefix: str = "current",
) -> dict[str, Any]:
    payloads = build_latent_vector_payloads(_runtime_loaded_artifacts(runtime_state))
    payload = payloads[entity_name]

    target = Path(local_output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    write_json(target, payload)

    ensure_storage_bucket(bucket)
    object_name = {
        "items": "item_latent_vectors.json",
        "components": "component_latent_vectors.json",
        "users": "user_latent_vectors.json",
    }[entity_name]
    row_key = {
        "items": "vectors_by_item_id",
        "components": "vectors_by_component_id",
        "users": "vectors_by_user_key",
    }[entity_name]
    storage_path = f"{storage_prefix.strip('/') or 'current'}/{object_name}"
    upload_json_to_storage(bucket, storage_path, payload)

    bucket_scope = ensure_vector_bucket(bucket)
    index_name = build_vector_index_name(bucket=bucket, entity_name=entity_name)
    index_scope = ensure_vector_index(
        bucket_scope=bucket_scope,
        index_name=index_name,
        dimension=int(payload["embedding_dim"]),
    )
    vectors = _payload_rows_to_vector_objects(
        entity_name=entity_name,
        rows_by_key=payload[row_key],
    )
    sync_summary = sync_vector_index(index_scope=index_scope, vectors=vectors)
    return {
        "entity_name": entity_name,
        "bucket": bucket,
        "storage_path": storage_path,
        "local_output_path": str(target),
        "index_name": index_name,
        "embedding_dim": int(payload["embedding_dim"]),
        **sync_summary,
    }


def _parse_event_timestamp(event: InteractionEvent) -> datetime | None:
    raw_value = event.created_at
    if not raw_value:
        return None
    normalized = str(raw_value).strip()
    if not normalized:
        return None
    if normalized.endswith("Z"):
        normalized = normalized[:-1] + "+00:00"
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _event_day_utc(event: InteractionEvent) -> str | None:
    parsed = _parse_event_timestamp(event)
    if parsed is None:
        return None
    return parsed.date().isoformat()


def _daily_item_update_loss(
    *,
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    event: InteractionEvent,
) -> Any | None:
    user_index = training_data.user_key_to_index.get(event.user_key)
    item_index = training_data.item_id_to_index.get(event.item_id)
    if user_index is None or item_index is None:
        return None

    user_tensor = torch.tensor([user_index], dtype=torch.long, device=training_data.device)
    item_tensor = torch.tensor([item_index], dtype=torch.long, device=training_data.device)
    item_embedding = model.item_embedding(
        item_tensor,
        training_data.item_foodspace[item_tensor],
        training_data.item_metadata[item_tensor],
    )
    positive_score = model.score_embeddings(user_tensor, item_tensor, item_embedding)

    candidate_item_ids = event.candidate_item_ids or tuple(training_data.item_ids)
    candidate_indices = [
        training_data.item_id_to_index[candidate_item_id]
        for candidate_item_id in candidate_item_ids
        if candidate_item_id in training_data.item_id_to_index
    ]
    candidate_indices = [index for index in candidate_indices if index != item_index]
    if not candidate_indices:
        candidate_indices = [
            index
            for index in training_data.item_id_to_index.values()
            if index != item_index
        ]
    if not candidate_indices:
        return None

    negative_index = candidate_indices[int(torch.randint(len(candidate_indices), (1,)).item())]
    negative_tensor = torch.tensor([negative_index], dtype=torch.long, device=training_data.device)
    negative_embedding = model.item_embedding(
        negative_tensor,
        training_data.item_foodspace[negative_tensor],
        training_data.item_metadata[negative_tensor],
    )
    negative_score = model.score_embeddings(user_tensor, negative_tensor, negative_embedding)
    loss = -F.logsigmoid(positive_score - negative_score).mean()

    if event.added_component_ids or event.removed_component_ids:
        edited_foodspace = training_data.item_foodspace[item_index].clone()
        for component_id in event.added_component_ids:
            component_index = training_data.component_id_to_index.get(component_id)
            if component_index is not None:
                edited_foodspace = edited_foodspace + training_data.component_foodspace[component_index]
        for component_id in event.removed_component_ids:
            component_index = training_data.component_id_to_index.get(component_id)
            if component_index is not None:
                edited_foodspace = edited_foodspace - training_data.component_foodspace[component_index]
        edited_embedding = model.item_embedding(
            item_tensor,
            edited_foodspace.unsqueeze(0),
            training_data.item_metadata[item_tensor],
        )
        edited_score = model.score_embeddings(user_tensor, item_tensor, edited_embedding)
        loss = loss + (model.config.edit_weight * -F.logsigmoid(edited_score - positive_score).mean())

    return loss * max(int(event.quantity or 1), 1)


def update_food_embeddings_from_daily_events(
    *,
    model: FoodspaceTwoTowerModel,
    training_data: FoodspaceTrainingData,
    events: Sequence[InteractionEvent],
    steps_per_event: int = 1,
    update_global_matrices: bool = False,
) -> list[dict[str, Any]]:
    parameter_groups: list[dict[str, Any]] = [
        {
            "params": [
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

    event_summaries: list[dict[str, Any]] = []
    for event in sorted(
        events,
        key=lambda current_event: (
            int(current_event.order_item_id or 0),
            int(current_event.order_id or 0),
        ),
    ):
        losses: list[float] = []
        for _ in range(max(steps_per_event, 1)):
            optimizer.zero_grad()
            loss = _daily_item_update_loss(
                model=model,
                training_data=training_data,
                event=event,
            )
            if loss is None:
                break
            loss.backward()
            optimizer.step()
            losses.append(float(loss.detach().cpu().item()))
        if losses:
            event_summaries.append(
                {
                    "order_item_id": event.order_item_id,
                    "order_id": event.order_id,
                    "item_id": event.item_id,
                    "user_key": event.user_key,
                    "losses": losses,
                }
            )
    return event_summaries


def process_user_embedding_updates_once(
    *,
    checkpoint_path: str | Path,
    bucket: str,
    local_output_path: str | Path,
    state_path: str | Path,
    lock_path: str | Path,
    device: str = "auto",
    steps_per_event: int = 2,
    update_global_matrices: bool = False,
) -> dict[str, Any]:
    with checkpoint_lock(lock_path):
        state = _load_state_file(
            state_path,
            default_payload={"last_processed_order_item_id": 0},
        )
        runtime_state = load_runtime_embedding_state(
            checkpoint_path=checkpoint_path,
            device=device,
        )
        pending_events = [
            event
            for event in runtime_state.training_data.interactions
            if int(event.order_item_id or 0) > int(state["last_processed_order_item_id"])
        ]
        pending_events.sort(key=lambda event: int(event.order_item_id or 0))
        if not pending_events:
            return {
                "processed_count": 0,
                "last_processed_order_item_id": int(state["last_processed_order_item_id"]),
            }

        runtime_state.model.train()
        event_summaries: list[dict[str, Any]] = []
        for event in pending_events:
            losses = online_update_from_event(
                runtime_state.model,
                runtime_state.training_data,
                event,
                steps=max(steps_per_event, 1),
                update_global_matrices=update_global_matrices,
            )
            event_summaries.append(
                {
                    "order_item_id": event.order_item_id,
                    "order_id": event.order_id,
                    "item_id": event.item_id,
                    "user_key": event.user_key,
                    "losses": losses,
                }
            )
        runtime_state.model.eval()
        runtime_state.model.save_checkpoint(checkpoint_path, runtime_state.training_data)

        publish_summary = publish_entity_payload(
            runtime_state=runtime_state,
            entity_name="users",
            bucket=bucket,
            local_output_path=local_output_path,
        )

        last_processed_order_item_id = max(int(event.order_item_id or 0) for event in pending_events)
        _save_state_file(
            state_path,
            {"last_processed_order_item_id": last_processed_order_item_id},
        )
        return {
            "processed_count": len(pending_events),
            "last_processed_order_item_id": last_processed_order_item_id,
            "publish": publish_summary,
            "events": event_summaries,
        }


def listen_for_user_embedding_updates(
    *,
    checkpoint_path: str | Path,
    bucket: str,
    local_output_path: str | Path,
    state_path: str | Path,
    lock_path: str | Path,
    device: str = "auto",
    poll_interval_seconds: float = 15.0,
    steps_per_event: int = 2,
    update_global_matrices: bool = False,
) -> None:
    while True:
        summary = process_user_embedding_updates_once(
            checkpoint_path=checkpoint_path,
            bucket=bucket,
            local_output_path=local_output_path,
            state_path=state_path,
            lock_path=lock_path,
            device=device,
            steps_per_event=steps_per_event,
            update_global_matrices=update_global_matrices,
        )
        print(json.dumps(summary, indent=2), flush=True)
        time.sleep(max(float(poll_interval_seconds), 0.1))


def process_daily_food_embedding_updates_once(
    *,
    checkpoint_path: str | Path,
    bucket: str,
    local_output_path: str | Path,
    state_path: str | Path,
    lock_path: str | Path,
    device: str = "auto",
    steps_per_event: int = 1,
    update_global_matrices: bool = False,
    target_day: str | None = None,
) -> dict[str, Any]:
    with checkpoint_lock(lock_path):
        state = _load_state_file(
            state_path,
            default_payload={"processed_days_utc": []},
        )
        processed_days = {
            str(day)
            for day in state.get("processed_days_utc", [])
            if isinstance(day, str)
        }
        runtime_state = load_runtime_embedding_state(
            checkpoint_path=checkpoint_path,
            device=device,
        )

        events_by_day: dict[str, list[InteractionEvent]] = {}
        for event in runtime_state.training_data.interactions:
            day = _event_day_utc(event)
            if day is None:
                continue
            events_by_day.setdefault(day, []).append(event)

        current_day_utc = datetime.now(UTC).date().isoformat()
        if target_day:
            pending_days = [target_day] if target_day in events_by_day else []
        else:
            pending_days = [
                day
                for day in sorted(events_by_day)
                if day < current_day_utc and day not in processed_days
            ]
        if not pending_days:
            return {
                "processed_day_count": 0,
                "processed_days_utc": sorted(processed_days),
            }

        runtime_state.model.train()
        day_summaries: list[dict[str, Any]] = []
        for day in pending_days:
            event_summaries = update_food_embeddings_from_daily_events(
                model=runtime_state.model,
                training_data=runtime_state.training_data,
                events=events_by_day.get(day, []),
                steps_per_event=steps_per_event,
                update_global_matrices=update_global_matrices,
            )
            processed_days.add(day)
            day_summaries.append(
                {
                    "day_utc": day,
                    "event_count": len(events_by_day.get(day, [])),
                    "updated_event_count": len(event_summaries),
                    "events": event_summaries,
                }
            )
        runtime_state.model.eval()
        runtime_state.model.save_checkpoint(checkpoint_path, runtime_state.training_data)

        publish_summary = publish_entity_payload(
            runtime_state=runtime_state,
            entity_name="items",
            bucket=bucket,
            local_output_path=local_output_path,
        )

        _save_state_file(
            state_path,
            {"processed_days_utc": sorted(processed_days)},
        )
        return {
            "processed_day_count": len(day_summaries),
            "processed_days_utc": sorted(processed_days),
            "publish": publish_summary,
            "days": day_summaries,
        }


def listen_for_daily_food_embedding_updates(
    *,
    checkpoint_path: str | Path,
    bucket: str,
    local_output_path: str | Path,
    state_path: str | Path,
    lock_path: str | Path,
    device: str = "auto",
    poll_interval_seconds: float = 900.0,
    steps_per_event: int = 1,
    update_global_matrices: bool = False,
) -> None:
    while True:
        summary = process_daily_food_embedding_updates_once(
            checkpoint_path=checkpoint_path,
            bucket=bucket,
            local_output_path=local_output_path,
            state_path=state_path,
            lock_path=lock_path,
            device=device,
            steps_per_event=steps_per_event,
            update_global_matrices=update_global_matrices,
        )
        print(json.dumps(summary, indent=2), flush=True)
        time.sleep(max(float(poll_interval_seconds), 1.0))
