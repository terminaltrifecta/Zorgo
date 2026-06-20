"""Shared helpers for rule-aware component customization recommendations."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from typing import Any, Iterable, Mapping, Sequence

try:
    from ..userspace_embedding_common import LoadedModelArtifacts, fetch_table_rows
except ImportError:
    import sys
    from pathlib import Path

    ml_api_root = Path(__file__).resolve().parents[3]
    if str(ml_api_root) not in sys.path:
        sys.path.insert(0, str(ml_api_root))
    from app.recommendation.userspace_embedding_common import LoadedModelArtifacts, fetch_table_rows


ADD_ACTIONS = {"add", "added", "extra", "include", "included", "plus"}
REMOVE_ACTIONS = {"remove", "removed", "omit", "without", "delete", "subtract", "minus"}
MAX_COMPONENT_RECOMMENDATIONS = 3


@dataclass(frozen=True)
class ComponentOption:
    component_id: int
    rule_id: int | None = None
    option_id: int | None = None
    upcharge_price: float | None = None
    group_name: str | None = None
    source: str = "rule_components"


@dataclass(frozen=True)
class ModificationEvent:
    component_id: int
    action: str


@dataclass(frozen=True)
class RecommendationContext:
    item_id: int
    user_key: str
    default_component_ids: set[int]
    current_component_ids: set[int]
    current_modification_events: tuple[ModificationEvent, ...]
    options_by_component_id: dict[int, list[ComponentOption]]
    warnings: tuple[str, ...] = ()


def customer_user_key(customer_id: int | str) -> str:
    text = str(customer_id).strip()
    if not text:
        raise ValueError("customer_id is required.")
    if ":" in text:
        return text
    return f"customer:{text}"


def coerce_item_id(item: int | str | Mapping[str, Any]) -> int:
    if isinstance(item, Mapping):
        for key in ("item_id", "id", "variant_id"):
            value = item.get(key)
            if value is not None:
                return int(value)
        raise ValueError("item mapping must contain item_id, id, or variant_id.")
    return int(item)


def _to_int(value: Any) -> int | None:
    if value is None:
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _to_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _first_int(row: Mapping[str, Any], keys: Sequence[str]) -> int | None:
    for key in keys:
        coerced = _to_int(row.get(key))
        if coerced is not None:
            return coerced
    return None


def _fetch_rows_safe(
    table_name: str,
    *,
    select: str = "*",
    order: str | None = None,
    filters: dict[str, Any] | None = None,
    warnings: list[str],
) -> list[dict[str, Any]]:
    try:
        return fetch_table_rows(
            table_name,
            select=select,
            order=order,
            filters=filters,
            allow_missing=True,
        )
    except Exception as exc:  # pragma: no cover - depends on live Supabase state.
        warnings.append(f"Could not fetch `{table_name}`: {exc}")
        return []


@lru_cache(maxsize=64)
def _fetch_static_rows_cached(
    table_name: str,
    select: str,
    order: str | None,
) -> tuple[dict[str, Any], ...]:
    return tuple(
        fetch_table_rows(
            table_name,
            select=select,
            order=order,
            allow_missing=True,
        )
    )


def _fetch_static_rows_safe(
    table_name: str,
    *,
    select: str = "*",
    order: str | None = None,
    warnings: list[str],
) -> list[dict[str, Any]]:
    try:
        return list(_fetch_static_rows_cached(table_name, select, order))
    except Exception as exc:  # pragma: no cover - depends on live Supabase state.
        warnings.append(f"Could not fetch `{table_name}`: {exc}")
        return []


@lru_cache(maxsize=4096)
def _default_component_rows_cached(item_id: int) -> tuple[dict[str, Any], ...]:
    return tuple(
        fetch_table_rows(
            "item_components",
            select="item_id,component_id,servings_per_item",
            order="component_id.asc",
            filters={"item_id": f"eq.{item_id}"},
            allow_missing=True,
        )
    )


def clear_component_recs_static_caches() -> None:
    _fetch_static_rows_cached.cache_clear()
    _default_component_rows_cached.cache_clear()


def _component_name(artifacts: LoadedModelArtifacts, component_id: int) -> str | None:
    row = artifacts.component_rows.get(component_id, {})
    name = row.get("name")
    return str(name) if name is not None else None


def _merge_item_row(
    *,
    item: int | str | Mapping[str, Any],
    item_id: int,
    artifacts: LoadedModelArtifacts,
) -> dict[str, Any]:
    row = dict(artifacts.item_rows.get(item_id, {}))
    if isinstance(item, Mapping):
        row.update(dict(item))
    return row


def _base_item_lookup(warnings: list[str]) -> dict[int, dict[str, Any]]:
    rows = _fetch_static_rows_safe(
        "base_items",
        order="base_item_id.asc",
        warnings=warnings,
    )
    lookup: dict[int, dict[str, Any]] = {}
    for row in rows:
        base_item_id = _first_int(row, ("base_item_id", "item_id", "id"))
        if base_item_id is not None:
            lookup[base_item_id] = row
    return lookup


def _rule_applies(
    row: Mapping[str, Any],
    *,
    item_id: int,
    base_item_id: int | None,
    category_id: int | None,
) -> bool:
    rule_item_id = _to_int(row.get("item_id"))
    rule_base_item_id = _to_int(row.get("base_item_id"))
    rule_category_id = _to_int(row.get("category_id"))
    return (
        (rule_item_id is not None and rule_item_id == item_id)
        or (base_item_id is not None and rule_base_item_id == base_item_id)
        or (category_id is not None and rule_category_id == category_id)
    )


def _build_component_options(
    *,
    item_id: int,
    item_row: Mapping[str, Any],
    artifacts: LoadedModelArtifacts,
    warnings: list[str],
) -> dict[int, list[ComponentOption]]:
    base_lookup = _base_item_lookup(warnings)
    base_item_id = _first_int(item_row, ("base_item_id", "baseItemId"))
    category_id = _first_int(item_row, ("category_id", "categoryId"))
    if category_id is None and base_item_id is not None:
        category_id = _first_int(base_lookup.get(base_item_id, {}), ("category_id", "categoryId"))

    rule_rows = _fetch_static_rows_safe(
        "item_rules",
        order="rule_id.asc",
        warnings=warnings,
    )
    relevant_rules: dict[int, Mapping[str, Any]] = {}
    for row in rule_rows:
        rule_id = _first_int(row, ("rule_id", "id"))
        if rule_id is None:
            continue
        if _rule_applies(row, item_id=item_id, base_item_id=base_item_id, category_id=category_id):
            relevant_rules[rule_id] = row

    rule_item_rows = _fetch_static_rows_safe(
        "rule_items",
        order="rule_id.asc",
        warnings=warnings,
    )
    relevant_option_ids: set[int] = set()
    for row in rule_item_rows:
        option_id = _first_int(row, ("option_id", "optionId"))
        row_item_id = _first_int(row, ("applies_to_item_id", "parent_item_id", "item_rule_item_id"))
        if row_item_id is None and option_id is not None:
            row_item_id = _first_int(row, ("item_id", "itemId"))
        if option_id is not None and row_item_id == item_id:
            relevant_option_ids.add(option_id)

    component_rows = _fetch_static_rows_safe(
        "rule_components",
        order="rule_id.asc",
        warnings=warnings,
    )

    options: dict[int, list[ComponentOption]] = {}
    for row in component_rows:
        component_id = _first_int(row, ("component_id", "componentId", "id"))
        rule_id = _first_int(row, ("rule_id", "ruleId"))
        option_id = _first_int(row, ("option_id", "optionId"))
        if component_id is None or component_id not in artifacts.component_ids:
            continue
        if relevant_option_ids and option_id is None and not relevant_rules:
            continue
        if relevant_option_ids and option_id is not None and option_id not in relevant_option_ids:
            continue
        if relevant_rules and rule_id not in relevant_rules:
            continue
        if not relevant_rules and not relevant_option_ids and rule_id is not None:
            continue

        rule_row = relevant_rules.get(rule_id or -1, {})
        option = ComponentOption(
            component_id=component_id,
            rule_id=rule_id,
            option_id=option_id,
            upcharge_price=_to_float(row.get("upcharge_price")),
            group_name=str(rule_row.get("group_name")) if rule_row.get("group_name") is not None else None,
        )
        options.setdefault(component_id, []).append(option)

    if not options:
        warnings.append("No matching rule_components found; add recommendations are unavailable for this item.")

    return options


def _default_component_ids(item_id: int, warnings: list[str]) -> set[int]:
    try:
        rows = list(_default_component_rows_cached(item_id))
    except Exception as exc:  # pragma: no cover - depends on live Supabase state.
        warnings.append(f"Could not fetch `item_components`: {exc}")
        rows = []
    component_ids: set[int] = set()
    for row in rows:
        component_id = _first_int(row, ("component_id", "componentId", "id"))
        if component_id is not None:
            component_ids.add(component_id)
    return component_ids


def _extract_component_id(raw: Any) -> int | None:
    if isinstance(raw, Mapping):
        if str(raw.get("type", "component")).lower() not in {"component", "components", ""}:
            if not any(key in raw for key in ("component_id", "componentId")):
                return None
        return _first_int(raw, ("component_id", "componentId", "id", "component"))
    return _to_int(raw)


def _infer_action(raw: Any, explicit_action: str | None = None) -> str:
    action_value = explicit_action
    if action_value is None and isinstance(raw, Mapping):
        for key in ("action", "operation", "type"):
            value = raw.get(key)
            if value is not None:
                action_value = str(value)
                break
        if raw.get("removed") is True or raw.get("is_removed") is True:
            action_value = "remove"
        quantity = _to_float(raw.get("quantity"))
        if quantity is not None and quantity <= 0:
            action_value = "remove"

    normalized = str(action_value or "add").strip().lower()
    if normalized in REMOVE_ACTIONS:
        return "remove"
    return "add"


def _iter_modification_events(
    raw: Any,
    *,
    explicit_action: str | None = None,
) -> Iterable[ModificationEvent]:
    if raw is None:
        return

    if isinstance(raw, Mapping):
        for key in ("additions", "added_components", "added_component_ids"):
            if key in raw:
                yield from _iter_modification_events(raw.get(key), explicit_action="add")
        for key in ("removals", "removed_components", "removed_component_ids"):
            if key in raw:
                yield from _iter_modification_events(raw.get(key), explicit_action="remove")
        for key in ("components", "selections", "current_modifications", "modifications"):
            if key in raw:
                yield from _iter_modification_events(raw.get(key), explicit_action=explicit_action)

        component_id = _extract_component_id(raw)
        if component_id is not None:
            yield ModificationEvent(component_id=component_id, action=_infer_action(raw, explicit_action))
        return

    if isinstance(raw, (str, bytes)):
        component_id = _extract_component_id(raw.decode() if isinstance(raw, bytes) else raw)
        if component_id is not None:
            yield ModificationEvent(component_id=component_id, action=_infer_action(raw, explicit_action))
        return

    if isinstance(raw, Sequence):
        for value in raw:
            yield from _iter_modification_events(value, explicit_action=explicit_action)
        return

    component_id = _extract_component_id(raw)
    if component_id is not None:
        yield ModificationEvent(component_id=component_id, action=_infer_action(raw, explicit_action))


def _current_component_ids(
    *,
    default_component_ids: set[int],
    modification_events: Sequence[ModificationEvent],
) -> set[int]:
    current = set(default_component_ids)
    for event in modification_events:
        if event.action == "remove":
            current.discard(event.component_id)
        else:
            current.add(event.component_id)
    return current


def build_recommendation_context(
    *,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any,
    artifacts: LoadedModelArtifacts,
) -> RecommendationContext:
    del location_id  # The item/rule schema currently scopes through item/base/category.

    item_id = coerce_item_id(item)
    if item_id not in artifacts.item_ids:
        raise KeyError(f"Unknown item id: {item_id}")

    user_key = customer_user_key(customer_id)
    if user_key not in artifacts.user_keys:
        raise KeyError(f"Unknown user key: {user_key}")

    warnings: list[str] = []
    item_row = _merge_item_row(item=item, item_id=item_id, artifacts=artifacts)
    default_component_ids = _default_component_ids(item_id, warnings)
    modification_events = tuple(_iter_modification_events(current_modifications))
    current_component_ids = _current_component_ids(
        default_component_ids=default_component_ids,
        modification_events=modification_events,
    )
    options_by_component_id = _build_component_options(
        item_id=item_id,
        item_row=item_row,
        artifacts=artifacts,
        warnings=warnings,
    )

    return RecommendationContext(
        item_id=item_id,
        user_key=user_key,
        default_component_ids=default_component_ids,
        current_component_ids=current_component_ids,
        current_modification_events=modification_events,
        options_by_component_id=options_by_component_id,
        warnings=tuple(warnings),
    )


def _best_option(options: Sequence[ComponentOption] | None) -> ComponentOption | None:
    if not options:
        return None
    return sorted(
        options,
        key=lambda option: (
            option.upcharge_price if option.upcharge_price is not None else 0.0,
            option.rule_id if option.rule_id is not None else -1,
            option.option_id if option.option_id is not None else -1,
        ),
    )[0]


def _score_embedding(
    *,
    artifacts: LoadedModelArtifacts,
    user_index: int,
    embedding: Any,
    distribution_target: bool,
) -> float:
    import torch

    user_tensor = torch.tensor([user_index], dtype=torch.long, device=artifacts.device)

    if distribution_target and artifacts.model.enable_density:
        score = artifacts.model.density_log_prob(user_tensor, embedding.unsqueeze(0))
        return float(score.item())

    user_vector = artifacts.model.user_embedding.weight[user_index]
    return float((user_vector * embedding).sum().item())


def rank_component_customizations(
    *,
    artifacts: LoadedModelArtifacts,
    context: RecommendationContext,
    top_k: int = 3,
    distribution_target: bool = False,
    location_id: int | None = None,
) -> list[dict[str, Any]]:
    acceptable_component_ids = set(context.options_by_component_id)
    if not acceptable_component_ids:
        return []

    import torch

    item_id_to_index = {value: index for index, value in enumerate(artifacts.item_ids)}
    component_id_to_index = {value: index for index, value in enumerate(artifacts.component_ids)}
    user_key_to_index = {value: index for index, value in enumerate(artifacts.user_keys)}

    item_index = item_id_to_index[context.item_id]
    user_index = user_key_to_index[context.user_key]

    with torch.no_grad():
        item_tensor = torch.tensor([item_index], dtype=torch.long, device=artifacts.device)
        base_embedding = artifacts.model.item_embedding(
            item_tensor,
            artifacts.item_foodspace[item_tensor],
            artifacts.item_metadata[item_tensor],
        ).squeeze(0)
        component_embeddings = artifacts.model.component_embedding(artifacts.component_foodspace)
        current_embedding = base_embedding.clone()

        for event in context.current_modification_events:
            component_id = event.component_id
            component_index = component_id_to_index.get(component_id)
            if component_index is not None:
                if event.action == "remove":
                    current_embedding = current_embedding - component_embeddings[component_index]
                else:
                    current_embedding = current_embedding + component_embeddings[component_index]

        base_score = _score_embedding(
            artifacts=artifacts,
            user_index=user_index,
            embedding=base_embedding,
            distribution_target=distribution_target,
        )
        current_score = _score_embedding(
            artifacts=artifacts,
            user_index=user_index,
            embedding=current_embedding,
            distribution_target=distribution_target,
        )

        recommendations: list[dict[str, Any]] = []
        add_candidates = acceptable_component_ids - context.current_component_ids
        remove_candidates = context.current_component_ids & acceptable_component_ids
        candidate_actions = [("add", add_candidates), ("remove", remove_candidates)]

        for action, component_ids in candidate_actions:
            for component_id in sorted(component_ids):
                component_index = component_id_to_index.get(component_id)
                if component_index is None:
                    continue
                option = _best_option(context.options_by_component_id.get(component_id))
                component_embedding = component_embeddings[component_index]
                edited_embedding = (
                    current_embedding + component_embedding
                    if action == "add"
                    else current_embedding - component_embedding
                )
                score = _score_embedding(
                    artifacts=artifacts,
                    user_index=user_index,
                    embedding=edited_embedding,
                    distribution_target=distribution_target,
                )
                delta = score - current_score
                if delta <= 0.0:
                    continue
                row = {
                    "action": action,
                    "component_id": component_id,
                    "component_name": _component_name(artifacts, component_id),
                    "quantity": 1,
                    "score": score,
                    "delta": delta,
                    "current_score": current_score,
                    "base_item_score": base_score,
                    "item_id": context.item_id,
                    "location_id": location_id,
                }
                if option is not None:
                    row.update(
                        {
                            "rule_id": option.rule_id,
                            "option_id": option.option_id,
                            "group_name": option.group_name,
                            "upcharge_price": option.upcharge_price,
                            "source": option.source,
                        }
                    )
                recommendations.append(row)

    recommendations.sort(key=lambda row: (row["delta"], row["score"]), reverse=True)
    return [
        {
            **row,
            "rank": index + 1,
        }
        for index, row in enumerate(
            recommendations[: min(max(int(top_k), 0), MAX_COMPONENT_RECOMMENDATIONS)]
        )
    ]


def safe_result(
    *,
    fn: Any,
    model: str,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    top_k: int,
    **kwargs: Any,
) -> dict[str, Any]:
    try:
        recommendations = fn(
            customer_id=customer_id,
            location_id=location_id,
            item=item,
            top_k=top_k,
            **kwargs,
        )
        return {
            "status": "success",
            "model": model,
            "customer_id": customer_id,
            "location_id": location_id,
            "item_id": coerce_item_id(item),
            "top_k": top_k,
            "recommendations": recommendations,
            "error": None,
        }
    except Exception as exc:
        item_id = None
        try:
            item_id = coerce_item_id(item)
        except Exception:
            pass
        return {
            "status": "error",
            "model": model,
            "customer_id": customer_id,
            "location_id": location_id,
            "item_id": item_id,
            "top_k": top_k,
            "recommendations": [],
            "error": str(exc),
        }
