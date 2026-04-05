"""Resolve monorepo root for dev scripts (pnpm-workspace.yaml marker)."""

from pathlib import Path


def repo_root() -> Path:
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "pnpm-workspace.yaml").is_file():
            return parent
    raise RuntimeError(
        "Could not find monorepo root (no pnpm-workspace.yaml in parent directories)."
    )
