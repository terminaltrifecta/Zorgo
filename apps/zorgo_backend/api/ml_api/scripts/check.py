import os
import sys
from pathlib import Path

import google.generativeai as genai

_scripts_dir = Path(__file__).resolve().parent
if str(_scripts_dir) not in sys.path:
    sys.path.insert(0, str(_scripts_dir))

from _repo_root import repo_root

try:
    # Optional: load the repo's ML API env file so this script can be run from repo root.
    from dotenv import load_dotenv

    load_dotenv(repo_root() / "apps/zorgo_backend/api/ml_api/.env", override=False)
except Exception:
    # If python-dotenv isn't installed (or anything else goes wrong), proceed with raw env vars.
    pass

api_key = os.getenv("GEMINI_API_KEY")
if not api_key or api_key == "placeholder_key_replace_later":
    raise SystemExit(
        "GEMINI_API_KEY is not set (or is still the placeholder).\n"
        "Set it in your shell environment, or update apps/zorgo_backend/api/ml_api/.env"
    )

genai.configure(api_key=api_key)

def _supports_generate_content(model: object) -> bool:
    methods = getattr(model, "supported_generation_methods", None)
    if not methods:
        return False
    return "generateContent" in methods


def _token_limits(model: object) -> tuple[int | None, int | None]:
    """Return (input_token_limit, output_token_limit) if exposed by the SDK."""
    in_lim = getattr(model, "input_token_limit", None)
    out_lim = getattr(model, "output_token_limit", None)
    return in_lim, out_lim


def _has_nonzero_limits(model: object) -> bool:
    in_lim, out_lim = _token_limits(model)
    # If the SDK doesn't expose limits, treat as unknown, not explicitly unusable.
    if in_lim is None or out_lim is None:
        return True
    if not isinstance(in_lim, int) or not isinstance(out_lim, int):
        return True
    return in_lim > 0 and out_lim > 0


print("Usable models (support generateContent; token limits shown when available):")
models = list(genai.list_models())
usable = [m for m in models if _supports_generate_content(m) and _has_nonzero_limits(m)]
for m in usable:
    in_lim, out_lim = _token_limits(m)
    print(f"{m.name} in={in_lim} out={out_lim}")

if os.getenv("DUMP_ALL_MODELS") == "1":
    print("\nAll models:")
    for m in models:
        in_lim, out_lim = _token_limits(m)
        print(
            f"{m.name} methods={getattr(m, 'supported_generation_methods', None)} in={in_lim} out={out_lim}"
        )
