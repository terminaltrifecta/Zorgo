"""Rule-by-rule optimization for highly customizable item builds.

This module is intentionally standalone: it does not change the current
component recommendation endpoint, which recommends the next best single edit.
Instead, it builds a legal final component set for items such as burritos where
multiple rule groups should be optimized together.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping, Sequence

try:
    from ._component_recs_common import (
        _component_name,
        _current_component_ids,
        _default_component_ids,
        _fetch_rows_safe,
        _first_int,
        _infer_action,
        _iter_modification_events,
        _merge_item_row,
        _rule_applies,
        _score_embedding,
        _to_float,
        _to_int,
        coerce_item_id,
        customer_user_key,
    )
    from ..userspace_embedding_32_dimensions.recommend_saved_model_32 import load_saved_model_artifacts_32
    from ..userspace_embedding_32_dimensions.run_saved_model_32 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_32,
    )
    from ..userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_128,
    )
    from ..userspace_embedding_common import LoadedModelArtifacts, load_trained_model_artifacts
except ImportError:
    ml_api_root = Path(__file__).resolve().parents[3]
    if str(ml_api_root) not in sys.path:
        sys.path.insert(0, str(ml_api_root))
    from app.recommendation.component_recs._component_recs_common import (
        _component_name,
        _current_component_ids,
        _default_component_ids,
        _fetch_rows_safe,
        _first_int,
        _infer_action,
        _iter_modification_events,
        _merge_item_row,
        _rule_applies,
        _score_embedding,
        _to_float,
        _to_int,
        coerce_item_id,
        customer_user_key,
    )
    from app.recommendation.userspace_embedding_32_dimensions.recommend_saved_model_32 import (
        load_saved_model_artifacts_32,
    )
    from app.recommendation.userspace_embedding_32_dimensions.run_saved_model_32 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_32,
    )
    from app.recommendation.userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_CHECKPOINT_PATH as DEFAULT_CHECKPOINT_PATH_128,
    )
    from app.recommendation.userspace_embedding_common import (
        LoadedModelArtifacts,
        load_trained_model_artifacts,
    )


CUSTOMIZABLE_NAME_KEYWORDS = (
    "burrito",
    "bowl",
    "plate",
    "salad",
    "sandwich",
    "wrap",
    "taco",
    "quesadilla",
)


@dataclass(frozen=True)
class RuleOption:
    component_id: int
    upcharge_price: float | None = None


@dataclass(frozen=True)
class ComponentRule:
    rule_id: int
    group_name: str | None
    min_selection: int
    max_selection: int | None
    included_quantity: int | None
    options: tuple[RuleOption, ...]
    scope: str


@dataclass(frozen=True)
class RuleTarget:
    selected_component_ids: tuple[int, ...]
    candidate_scores: dict[int, float]


def _load_saved_model_artifacts_128(
    *,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
) -> LoadedModelArtifacts:
    checkpoint = Path(checkpoint_path) if checkpoint_path else DEFAULT_CHECKPOINT_PATH_128
    return load_trained_model_artifacts(checkpoint, device=device)


def _row_text(row: Mapping[str, Any], keys: Sequence[str]) -> str:
    return " ".join(str(row.get(key) or "") for key in keys).strip().lower()


def _scope_for_rule(rule: Mapping[str, Any]) -> str:
    if _to_int(rule.get("item_id")) is not None:
        return "item"
    if _to_int(rule.get("base_item_id")) is not None:
        return "base_item"
    if _to_int(rule.get("category_id")) is not None:
        return "category"
    return "unknown"


def _base_item_lookup(warnings: list[str]) -> dict[int, dict[str, Any]]:
    rows = _fetch_rows_safe(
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


def _relevant_component_rules(
    *,
    item_id: int,
    item_row: Mapping[str, Any],
    artifacts: LoadedModelArtifacts,
    warnings: list[str],
) -> tuple[list[ComponentRule], dict[str, Any]]:
    base_lookup = _base_item_lookup(warnings)
    base_item_id = _first_int(item_row, ("base_item_id", "baseItemId"))
    base_row = base_lookup.get(base_item_id or -1, {})
    category_id = _first_int(item_row, ("category_id", "categoryId"))
    if category_id is None:
        category_id = _first_int(base_row, ("category_id", "categoryId"))

    rule_rows = _fetch_rows_safe(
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

    component_rows = _fetch_rows_safe(
        "rule_components",
        order="rule_id.asc,component_id.asc",
        warnings=warnings,
    )
    options_by_rule_id: dict[int, list[RuleOption]] = {}
    for row in component_rows:
        rule_id = _first_int(row, ("rule_id", "ruleId"))
        component_id = _first_int(row, ("component_id", "componentId", "id"))
        if rule_id is None or component_id is None:
            continue
        if rule_id not in relevant_rules or component_id not in artifacts.component_ids:
            continue
        options_by_rule_id.setdefault(rule_id, []).append(
            RuleOption(
                component_id=component_id,
                upcharge_price=_to_float(row.get("upcharge_price")),
            )
        )

    rules: list[ComponentRule] = []
    for rule_id, row in sorted(relevant_rules.items()):
        options = tuple(options_by_rule_id.get(rule_id, ()))
        if not options:
            continue
        min_selection = max(_to_int(row.get("min_selection")) or 0, 0)
        max_selection = _to_int(row.get("max_selection"))
        if max_selection is not None and max_selection <= 0:
            max_selection = None
        rules.append(
            ComponentRule(
                rule_id=rule_id,
                group_name=str(row.get("group_name")) if row.get("group_name") is not None else None,
                min_selection=min_selection,
                max_selection=max_selection,
                included_quantity=_to_int(row.get("included_quantity")),
                options=options,
                scope=_scope_for_rule(row),
            )
        )

    return rules, {
        "base_item_id": base_item_id,
        "category_id": category_id,
        "base_item": base_row,
    }


def _is_highly_customizable(
    *,
    item_row: Mapping[str, Any],
    base_row: Mapping[str, Any],
    rules: Sequence[ComponentRule],
    min_rule_count: int,
    min_option_count: int,
    name_keywords: Sequence[str],
) -> tuple[bool, str]:
    option_count = sum(len(rule.options) for rule in rules)
    searchable_name = " ".join(
        (
            _row_text(item_row, ("name", "display_name", "title")),
            _row_text(base_row, ("name", "display_name", "title")),
        )
    )
    keyword_match = next((keyword for keyword in name_keywords if keyword in searchable_name), None)
    if keyword_match and rules:
        return True, f"name contains `{keyword_match}` and component rules are available"
    if len(rules) >= min_rule_count and option_count >= min_option_count:
        return True, f"{len(rules)} component rule groups with {option_count} options"
    return False, f"only {len(rules)} component rule groups with {option_count} options"


def _component_row(component_id: int, artifacts: LoadedModelArtifacts) -> dict[str, Any] | None:
    row = artifacts.component_rows.get(component_id)
    return dict(row) if row else None


def _legal_count(count: int, rule: ComponentRule) -> bool:
    if count < rule.min_selection:
        return False
    if rule.max_selection is not None and count > rule.max_selection:
        return False
    return True


def _choose_rule_target(
    *,
    rule: ComponentRule,
    neutral_embedding: Any,
    artifacts: LoadedModelArtifacts,
    user_index: int,
    component_embeddings: Any,
    component_id_to_index: Mapping[int, int],
    distribution_target: bool,
) -> RuleTarget:
    candidate_scores: dict[int, float] = {}
    neutral_score = _score_embedding(
        artifacts=artifacts,
        user_index=user_index,
        embedding=neutral_embedding,
        distribution_target=distribution_target,
    )

    for option in rule.options:
        component_index = component_id_to_index.get(option.component_id)
        if component_index is None:
            continue
        score = _score_embedding(
            artifacts=artifacts,
            user_index=user_index,
            embedding=neutral_embedding + component_embeddings[component_index],
            distribution_target=distribution_target,
        )
        candidate_scores[option.component_id] = score - neutral_score

    ordered_component_ids = tuple(
        component_id
        for component_id, _ in sorted(
            candidate_scores.items(),
            key=lambda item: (item[1], item[0]),
            reverse=True,
        )
    )
    upper = rule.max_selection if rule.max_selection is not None else len(ordered_component_ids)
    upper = min(max(upper, rule.min_selection), len(ordered_component_ids))

    if rule.min_selection == 0:
        desired_count = min(
            upper,
            sum(1 for component_id in ordered_component_ids if candidate_scores[component_id] > 0.0),
        )
    else:
        positive_count = sum(
            1 for component_id in ordered_component_ids if candidate_scores[component_id] > 0.0
        )
        desired_count = min(upper, max(rule.min_selection, positive_count))

    return RuleTarget(
        selected_component_ids=ordered_component_ids[:desired_count],
        candidate_scores=candidate_scores,
    )


def _component_payload(
    *,
    component_id: int,
    artifacts: LoadedModelArtifacts,
    rule: ComponentRule,
    upcharge_price: float | None,
) -> dict[str, Any]:
    return {
        "component_id": component_id,
        "component_name": _component_name(artifacts, component_id),
        "component": _component_row(component_id, artifacts),
        "rule_id": rule.rule_id,
        "group_name": rule.group_name,
        "upcharge_price": upcharge_price,
    }


def _upcharge_by_component(rule: ComponentRule) -> dict[int, float | None]:
    return {option.component_id: option.upcharge_price for option in rule.options}


def optimize_customizable_item_build(
    *,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any = None,
    artifacts: LoadedModelArtifacts,
    distribution_target: bool = False,
    require_highly_customizable: bool = True,
    min_customizable_rule_count: int = 2,
    min_customizable_option_count: int = 6,
    customizable_name_keywords: Sequence[str] = CUSTOMIZABLE_NAME_KEYWORDS,
) -> dict[str, Any]:
    """Return a legal, rule-by-rule optimized final component build.

    The optimizer handles each component-backed rule independently. Within a
    rule, it chooses the highest-scoring components subject to `min_selection`
    and `max_selection`, then applies that target before moving to the next
    rule.
    """

    del location_id  # Rules are currently scoped by item/base/category.

    item_id = coerce_item_id(item)
    if item_id not in artifacts.item_ids:
        raise KeyError(f"Unknown item id: {item_id}")

    user_key = customer_user_key(customer_id)
    if user_key not in artifacts.user_keys:
        raise KeyError(f"Unknown user key: {user_key}")

    warnings: list[str] = []
    item_row = _merge_item_row(item=item, item_id=item_id, artifacts=artifacts)
    rules, item_scope = _relevant_component_rules(
        item_id=item_id,
        item_row=item_row,
        artifacts=artifacts,
        warnings=warnings,
    )
    is_customizable, eligibility_reason = _is_highly_customizable(
        item_row=item_row,
        base_row=item_scope["base_item"],
        rules=rules,
        min_rule_count=min_customizable_rule_count,
        min_option_count=min_customizable_option_count,
        name_keywords=customizable_name_keywords,
    )
    if require_highly_customizable and not is_customizable:
        return {
            "status": "ineligible",
            "item_id": item_id,
            "is_highly_customizable": False,
            "eligibility_reason": eligibility_reason,
            "recommendations": [],
            "rule_optimizations": [],
            "warnings": warnings,
        }

    import torch

    item_id_to_index = {value: index for index, value in enumerate(artifacts.item_ids)}
    component_id_to_index = {value: index for index, value in enumerate(artifacts.component_ids)}
    user_key_to_index = {value: index for index, value in enumerate(artifacts.user_keys)}

    item_index = item_id_to_index[item_id]
    user_index = user_key_to_index[user_key]

    default_component_ids = _default_component_ids(item_id, warnings)
    modification_events = tuple(_iter_modification_events(current_modifications))
    current_component_ids = _current_component_ids(
        default_component_ids=default_component_ids,
        modification_events=modification_events,
    )
    optimized_component_ids = set(current_component_ids)

    with torch.no_grad():
        item_tensor = torch.tensor([item_index], dtype=torch.long, device=artifacts.device)
        base_embedding = artifacts.model.item_embedding(
            item_tensor,
            artifacts.item_foodspace[item_tensor],
            artifacts.item_metadata[item_tensor],
        ).squeeze(0)
        component_embeddings = artifacts.model.component_embedding(artifacts.component_foodspace)
        current_embedding = base_embedding.clone()

        for event in modification_events:
            component_index = component_id_to_index.get(event.component_id)
            if component_index is None:
                continue
            if event.action == "remove":
                current_embedding = current_embedding - component_embeddings[component_index]
            else:
                current_embedding = current_embedding + component_embeddings[component_index]

        original_score = _score_embedding(
            artifacts=artifacts,
            user_index=user_index,
            embedding=current_embedding,
            distribution_target=distribution_target,
        )
        optimized_embedding = current_embedding.clone()

        recommendations: list[dict[str, Any]] = []
        rule_optimizations: list[dict[str, Any]] = []

        for rule in rules:
            rule_component_ids = {option.component_id for option in rule.options}
            before_ids = tuple(sorted(optimized_component_ids & rule_component_ids))
            before_embedding = optimized_embedding.clone()
            neutral_embedding = optimized_embedding.clone()
            for component_id in before_ids:
                component_index = component_id_to_index.get(component_id)
                if component_index is not None:
                    neutral_embedding = neutral_embedding - component_embeddings[component_index]

            target = _choose_rule_target(
                rule=rule,
                neutral_embedding=neutral_embedding,
                artifacts=artifacts,
                user_index=user_index,
                component_embeddings=component_embeddings,
                component_id_to_index=component_id_to_index,
                distribution_target=distribution_target,
            )
            after_ids = tuple(sorted(target.selected_component_ids))
            after_set = set(after_ids)
            upcharge_by_component = _upcharge_by_component(rule)

            optimized_embedding = neutral_embedding.clone()
            for component_id in after_ids:
                component_index = component_id_to_index.get(component_id)
                if component_index is not None:
                    optimized_embedding = optimized_embedding + component_embeddings[component_index]
            optimized_component_ids.difference_update(rule_component_ids)
            optimized_component_ids.update(after_set)

            rule_before_score = _score_embedding(
                artifacts=artifacts,
                user_index=user_index,
                embedding=before_embedding,
                distribution_target=distribution_target,
            )
            rule_after_score = _score_embedding(
                artifacts=artifacts,
                user_index=user_index,
                embedding=optimized_embedding,
                distribution_target=distribution_target,
            )

            for component_id in sorted(set(before_ids) - after_set):
                recommendations.append(
                    {
                        "action": _infer_action({"component_id": component_id}, explicit_action="remove"),
                        **_component_payload(
                            component_id=component_id,
                            artifacts=artifacts,
                            rule=rule,
                            upcharge_price=upcharge_by_component.get(component_id),
                        ),
                        "quantity": 1,
                        "component_delta": -target.candidate_scores.get(component_id, 0.0),
                    }
                )
            for component_id in sorted(after_set - set(before_ids)):
                recommendations.append(
                    {
                        "action": _infer_action({"component_id": component_id}, explicit_action="add"),
                        **_component_payload(
                            component_id=component_id,
                            artifacts=artifacts,
                            rule=rule,
                            upcharge_price=upcharge_by_component.get(component_id),
                        ),
                        "quantity": 1,
                        "component_delta": target.candidate_scores.get(component_id, 0.0),
                    }
                )

            rule_optimizations.append(
                {
                    "rule_id": rule.rule_id,
                    "group_name": rule.group_name,
                    "scope": rule.scope,
                    "min_selection": rule.min_selection,
                    "max_selection": rule.max_selection,
                    "included_quantity": rule.included_quantity,
                    "before_component_ids": list(before_ids),
                    "after_component_ids": list(after_ids),
                    "before_legal": _legal_count(len(before_ids), rule),
                    "after_legal": _legal_count(len(after_ids), rule),
                    "score_before_rule": rule_before_score,
                    "score_after_rule": rule_after_score,
                    "delta": rule_after_score - rule_before_score,
                }
            )

        optimized_score = _score_embedding(
            artifacts=artifacts,
            user_index=user_index,
            embedding=optimized_embedding,
            distribution_target=distribution_target,
        )

    for rank, recommendation in enumerate(recommendations, start=1):
        recommendation["rank"] = rank

    return {
        "status": "success",
        "item_id": item_id,
        "base_item_id": item_scope["base_item_id"],
        "category_id": item_scope["category_id"],
        "is_highly_customizable": is_customizable,
        "eligibility_reason": eligibility_reason,
        "current_score": original_score,
        "optimized_score": optimized_score,
        "delta": optimized_score - original_score,
        "current_component_ids": sorted(current_component_ids),
        "optimized_component_ids": sorted(optimized_component_ids),
        "recommendations": recommendations,
        "rule_optimizations": rule_optimizations,
        "warnings": warnings,
    }


def recommend_customizable_item_optimization_32(
    *,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any = None,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    artifacts: LoadedModelArtifacts | None = None,
    require_highly_customizable: bool = True,
) -> dict[str, Any]:
    loaded_artifacts = artifacts or load_saved_model_artifacts_32(
        checkpoint_path=checkpoint_path or DEFAULT_CHECKPOINT_PATH_32,
        device=device,
    )
    return optimize_customizable_item_build(
        customer_id=customer_id,
        location_id=location_id,
        item=item,
        current_modifications=current_modifications,
        artifacts=loaded_artifacts,
        distribution_target=False,
        require_highly_customizable=require_highly_customizable,
    )


def recommend_customizable_item_optimization_128(
    *,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any = None,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    artifacts: LoadedModelArtifacts | None = None,
    require_highly_customizable: bool = True,
) -> dict[str, Any]:
    loaded_artifacts = artifacts or _load_saved_model_artifacts_128(
        checkpoint_path=checkpoint_path or DEFAULT_CHECKPOINT_PATH_128,
        device=device,
    )
    return optimize_customizable_item_build(
        customer_id=customer_id,
        location_id=location_id,
        item=item,
        current_modifications=current_modifications,
        artifacts=loaded_artifacts,
        distribution_target=True,
        require_highly_customizable=require_highly_customizable,
    )


def safe_recommend_customizable_item_optimization(
    *,
    model: str,
    customer_id: int | str,
    location_id: int,
    item: int | str | Mapping[str, Any],
    current_modifications: Any = None,
    checkpoint_path: str | Path | None = None,
    device: str = "auto",
    require_highly_customizable: bool = True,
) -> dict[str, Any]:
    try:
        if model == "128d":
            result = recommend_customizable_item_optimization_128(
                customer_id=customer_id,
                location_id=location_id,
                item=item,
                current_modifications=current_modifications,
                checkpoint_path=checkpoint_path,
                device=device,
                require_highly_customizable=require_highly_customizable,
            )
        else:
            result = recommend_customizable_item_optimization_32(
                customer_id=customer_id,
                location_id=location_id,
                item=item,
                current_modifications=current_modifications,
                checkpoint_path=checkpoint_path,
                device=device,
                require_highly_customizable=require_highly_customizable,
            )
        return {
            "ok": True,
            "model": model,
            "customer_id": customer_id,
            "location_id": location_id,
            **result,
            "error": None,
        }
    except Exception as exc:
        item_id = None
        try:
            item_id = coerce_item_id(item)
        except Exception:
            pass
        return {
            "ok": False,
            "model": model,
            "customer_id": customer_id,
            "location_id": location_id,
            "item_id": item_id,
            "recommendations": [],
            "rule_optimizations": [],
            "error": str(exc),
        }


def _parse_json_arg(raw: str | None) -> Any:
    if not raw:
        return None
    return json.loads(raw)


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Optimize a highly customizable item build.")
    parser.add_argument("--customer-id", required=True)
    parser.add_argument("--location-id", required=True, type=int)
    parser.add_argument("--item-id", required=True, type=int)
    parser.add_argument("--current-modifications-json", default="")
    parser.add_argument("--model", choices=("32d", "128d"), default="32d")
    parser.add_argument("--device", default="auto")
    parser.add_argument("--checkpoint-path", default="")
    parser.add_argument("--allow-any-item", action="store_true")
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    result = safe_recommend_customizable_item_optimization(
        model=args.model,
        customer_id=args.customer_id,
        location_id=args.location_id,
        item=args.item_id,
        current_modifications=_parse_json_arg(args.current_modifications_json),
        checkpoint_path=args.checkpoint_path or None,
        device=args.device,
        require_highly_customizable=not args.allow_any_item,
    )
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if result["ok"] else 1)
