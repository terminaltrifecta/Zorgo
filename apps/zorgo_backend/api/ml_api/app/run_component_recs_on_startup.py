"""Warm component recommendation model caches during API startup."""

from __future__ import annotations

import logging
import os
import re
import time
from dataclasses import dataclass
from typing import Any, Iterable


DEFAULT_STARTUP_DIMS = (32, 128)
SUPPORTED_STARTUP_DIMS = {32, 128}


@dataclass(frozen=True)
class ComponentRecStartupWarmupResult:
    dim: int
    status: str
    elapsed_ms: int
    error: str | None = None


def _parse_startup_dims(raw_value: str | None) -> tuple[int, ...]:
    if raw_value is None:
        return DEFAULT_STARTUP_DIMS

    normalized = raw_value.strip().lower()
    if normalized in {"", "all", "both", "32/128", "128/32"}:
        return DEFAULT_STARTUP_DIMS
    if normalized in {"none", "off", "false", "0"}:
        return ()

    dims: list[int] = []
    for part in re.split(r"[,/ ]+", normalized):
        if not part:
            continue
        try:
            dim = int(part)
        except ValueError as exc:
            raise ValueError("COMPONENT_RECS_STARTUP_DIMS must contain only 32 and/or 128.") from exc
        if dim not in SUPPORTED_STARTUP_DIMS:
            raise ValueError("COMPONENT_RECS_STARTUP_DIMS must contain only 32 and/or 128.")
        if dim not in dims:
            dims.append(dim)
    return tuple(dims)


def startup_dims() -> tuple[int, ...]:
    return _parse_startup_dims(os.environ.get("COMPONENT_RECS_STARTUP_DIMS"))


def load_component_recs_artifacts(dim: int, *, device: str = "auto") -> Any:
    from app.recommendation.simultaneous_suggestions_and_component_edits import (
        _load_artifacts_for_dim,
        resolve_foodspace_dim,
    )

    return _load_artifacts_for_dim(resolve_foodspace_dim(dim), device)


def run_component_recs_on_startup(
    *,
    dims: Iterable[int] | None = None,
    device: str = "auto",
    logger: logging.Logger | None = None,
) -> list[ComponentRecStartupWarmupResult]:
    active_logger = logger or logging.getLogger(__name__)
    try:
        dims_to_warm = tuple(dims) if dims is not None else startup_dims()
    except Exception as exc:
        active_logger.warning("Component recommendation startup warmup skipped: %s", exc)
        return []
    if not dims_to_warm:
        active_logger.info("Component recommendation startup warmup skipped.")
        return []

    from app.recommendation.simultaneous_suggestions_and_component_edits import (
        _refresh_caches_if_checkpoint_changed,
        resolve_foodspace_dim,
    )

    results: list[ComponentRecStartupWarmupResult] = []
    for raw_dim in dims_to_warm:
        dim = resolve_foodspace_dim(raw_dim)
        started_at = time.perf_counter()
        try:
            _refresh_caches_if_checkpoint_changed(dim)
            artifacts = load_component_recs_artifacts(dim, device=device)
            elapsed_ms = round((time.perf_counter() - started_at) * 1000)
            active_logger.info(
                "Warmed %sD component recommendation artifacts in %sms.",
                artifacts.config.embedding_dim,
                elapsed_ms,
            )
            results.append(
                ComponentRecStartupWarmupResult(
                    dim=dim,
                    status="success",
                    elapsed_ms=elapsed_ms,
                )
            )
        except Exception as exc:  # pragma: no cover - depends on runtime model/Supabase state.
            elapsed_ms = round((time.perf_counter() - started_at) * 1000)
            active_logger.warning(
                "Could not warm %sD component recommendation artifacts at startup: %s",
                dim,
                exc,
            )
            results.append(
                ComponentRecStartupWarmupResult(
                    dim=dim,
                    status="error",
                    elapsed_ms=elapsed_ms,
                    error=str(exc),
                )
            )
    return results
