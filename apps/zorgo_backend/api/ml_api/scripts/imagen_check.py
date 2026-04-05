"""Quick smoke-test for Imagen availability and (if supported) image generation.

This script is intentionally standalone and safe:
- Loads GEMINI_API_KEY from the repo's ML API .env (if present)
- Lists Imagen models returned by the Google GenAI Python SDK
- Optionally performs a tiny generation request

Usage (from repo root):
  /path/to/.venv/bin/python apps/zorgo_backend/api/ml_api/scripts/imagen_check.py

To actually attempt to generate an image:
  RUN_GENERATE=1 /path/to/.venv/bin/python apps/zorgo_backend/api/ml_api/scripts/imagen_check.py

Notes:
- The repo currently uses `google-generativeai`. This SDK has historically focused on Gemini
  (generateContent). Imagen models commonly expose `predict` methods, and support in
  google-generativeai can vary by version.
- If generation isn't supported in your installed SDK, this script will tell you what to install
  next rather than failing silently.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Allow importing sibling helper when run as script
_scripts_dir = Path(__file__).resolve().parent
if str(_scripts_dir) not in sys.path:
    sys.path.insert(0, str(_scripts_dir))

from _repo_root import repo_root


def _load_env() -> None:
    try:
        from dotenv import load_dotenv

        load_dotenv(repo_root() / "apps/zorgo_backend/api/ml_api/.env", override=False)
    except Exception:
        pass


def _get_api_key() -> str:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "placeholder_key_replace_later":
        raise SystemExit(
            "GEMINI_API_KEY is not set (or is still the placeholder).\n"
            "Set it in your shell, or update apps/zorgo_backend/api/ml_api/.env"
        )
    return api_key


def main() -> None:
    _load_env()
    api_key = _get_api_key()

    # google-generativeai (genai) can list models, including imagen models.
    import google.generativeai as genai

    genai.configure(api_key=api_key)

    models = list(genai.list_models())
    imagen_models = [m for m in models if str(getattr(m, "name", "")).startswith("models/imagen-")]

    if not imagen_models:
        print("No Imagen models found for this key (models/imagen-*).")
        print("Tip: run the existing check.py to confirm you can list Gemini models.")
        return

    print("Imagen models available to this key:")
    for m in imagen_models:
        print(
            f"{m.name} methods={getattr(m, 'supported_generation_methods', None)}"
        )

    if os.getenv("RUN_GENERATE") != "1":
        print("\nSkipping generation test (set RUN_GENERATE=1 to try).")
        return

    # Attempt a minimal image generation.
    # IMPORTANT: Support for Imagen generation may not exist in the installed `google-generativeai`.
    # We'll try a best-effort call and give actionable next steps if unsupported.
    model_name = os.getenv("IMAGEN_MODEL") or "models/imagen-4.0-fast-generate-001"
    prompt = os.getenv("IMAGEN_PROMPT") or "A simple photo of a hamburger on a white background, studio lighting"

    print(f"\nAttempting Imagen generation: model={model_name}")

    try:
        # Some versions of google-generativeai may expose a GenerativeModel wrapper that doesn't
        # work for Imagen. We'll attempt it anyway.
        model = genai.GenerativeModel(model_name)
        resp = model.generate_content(prompt)
        print("Generation call returned. Raw response type:", type(resp))
        print("NOTE: If you don't see image bytes/parts, this SDK may not support Imagen output.")
        print(resp)
    except Exception as e:
        print("\nImagen generation attempt failed with the currently installed SDK.")
        print("Error:", repr(e))
        print(
            "\nNext steps:\n"
            "- If you need true image-to-image or text-to-image generation, consider using the newer\n"
            "  Google GenAI SDK ('google-genai') which supports image generation APIs more directly.\n"
            "- Or call Imagen via the REST API from a small script (we can add that here if you want).\n"
            "\nFor now, this script confirms whether Imagen models are visible to your key."
        )


if __name__ == "__main__":
    main()
