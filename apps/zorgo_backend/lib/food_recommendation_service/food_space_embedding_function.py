"""Map free-text foods onto FNDDS food codes with Gemini + a local CSV catalog."""

from __future__ import annotations

import csv
import json
import os
import re
from dataclasses import dataclass
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path
from typing import Any

try:
    from google import genai
    from google.genai import types
except ImportError as exc:  # pragma: no cover - dependency presence is environment-specific.
    genai = None
    types = None
    _GENAI_IMPORT_ERROR = exc
else:
    _GENAI_IMPORT_ERROR = None

try:
    from .prior_embedding_files.item_ingredient_embedding_functions import _load_local_dotenv
except ImportError:
    from apps.zorgo_backend.lib.food_recommendation_service.prior_embedding_files.item_ingredient_embedding_functions import _load_local_dotenv


DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"
DEFAULT_CANDIDATE_LIMIT = 20
FNDDS_CSV_PATH = Path(__file__).resolve().with_name("fndds_ingredients.csv")
FNDDS_CODE_RE = re.compile(r"\b\d{4,8}\b")
TOKEN_RE = re.compile(r"[a-z0-9]+")


@dataclass(frozen=True)
class FnddsCandidate:
    food_code: int
    food_description: str
    score: float


def _required_env(name: str) -> str:
    _load_local_dotenv()
    value = os.getenv(name, "").strip()
    if not value:
        raise ValueError(f"Missing required environment variable: {name}")
    return value


def _require_gemini_sdk() -> None:
    if genai is None or types is None:
        raise ImportError(
            "The `google-genai` package is required. Install it with `pip install google-genai`."
        ) from _GENAI_IMPORT_ERROR


@lru_cache(maxsize=1)
def _gemini_client() -> Any:
    _require_gemini_sdk()
    return genai.Client(api_key=_required_env("GEMINI_API_KEY"))


def _tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def _combined_food_text(food_name: str, characteristics: dict[str, Any] | None) -> str:
    parts = [food_name.strip()]
    if characteristics:
        for key, value in characteristics.items():
            if value is None:
                continue
            text = str(value).strip()
            if text:
                parts.append(f"{key} {text}")
    return " ".join(part for part in parts if part)


@lru_cache(maxsize=1)
def _fndds_food_catalog() -> dict[int, str]:
    catalog: dict[int, str] = {}
    if not FNDDS_CSV_PATH.exists():
        raise FileNotFoundError(
            f"Missing local FNDDS catalog CSV at {FNDDS_CSV_PATH}. Generate or place the file before using this helper."
        )

    with FNDDS_CSV_PATH.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            try:
                food_code = int(str(row.get("food_code") or "").strip())
            except ValueError:
                continue
            main_food_description = str(row.get("main_food_description") or "").strip()
            wweia_category_description = str(row.get("wweia_category_description") or "").strip()
            ingredient_description = str(row.get("ingredient_description") or "").strip()

            description_parts = [main_food_description]
            if wweia_category_description and wweia_category_description != main_food_description:
                description_parts.append(wweia_category_description)
            if ingredient_description and ingredient_description != main_food_description:
                description_parts.append(ingredient_description)

            food_description = " | ".join(part for part in description_parts if part)
            if not food_description:
                continue
            catalog.setdefault(food_code, food_description)

    if not catalog:
        raise ValueError(
            f"No valid food rows were found in local CSV catalog `{FNDDS_CSV_PATH.name}`."
        )

    return catalog


def _candidate_score(query: str, food_description: str) -> float:
    query_tokens = set(_tokenize(query))
    description_tokens = set(_tokenize(food_description))
    token_overlap = len(query_tokens & description_tokens) / max(1, len(query_tokens))
    sequence_ratio = SequenceMatcher(None, query.lower(), food_description.lower()).ratio()
    substring_bonus = 0.15 if query.lower() in food_description.lower() else 0.0
    return (token_overlap * 0.65) + (sequence_ratio * 0.35) + substring_bonus


def _shortlist_candidates(
    food_name: str,
    characteristics: dict[str, Any] | None = None,
    candidate_limit: int = DEFAULT_CANDIDATE_LIMIT,
) -> list[FnddsCandidate]:
    if candidate_limit < 1:
        raise ValueError("candidate_limit must be at least 1.")

    query = _combined_food_text(food_name, characteristics)
    catalog = _fndds_food_catalog()
    scored_candidates = [
        FnddsCandidate(
            food_code=food_code,
            food_description=food_description,
            score=_candidate_score(query, food_description),
        )
        for food_code, food_description in catalog.items()
    ]
    scored_candidates.sort(
        key=lambda candidate: (
            candidate.score,
            -len(candidate.food_description),
            -candidate.food_code,
        ),
        reverse=True,
    )
    return scored_candidates[:candidate_limit]


def _candidate_prompt(
    food_name: str,
    characteristics: dict[str, Any] | None,
    candidates: list[FnddsCandidate],
) -> str:
    characteristics_block = ""
    if characteristics:
        characteristic_lines = [
            f"- {key}: {value}"
            for key, value in characteristics.items()
            if value is not None and str(value).strip()
        ]
        if characteristic_lines:
            characteristics_block = "Optional characteristics:\n" + "\n".join(characteristic_lines) + "\n\n"

    candidate_lines = "\n".join(
        f"{candidate.food_code}: {candidate.food_description}" for candidate in candidates
    )
    return (
        "Choose the single USDA FNDDS food-table item that best matches the input food.\n"
        "You must choose from the candidate list. Do not invent new codes.\n"
        "Return JSON with one key named `food_code`.\n\n"
        f"zorgo_ingredients.name:\n- {food_name.strip()}\n\n"
        f"{characteristics_block}"
        f"Candidate FNDDS food-table rows:\n{candidate_lines}"
    )


def _response_text(response: Any) -> str:
    text = getattr(response, "text", "") or ""
    if text:
        return text
    return str(response)


def _extract_code_from_llm_output(raw_output: str) -> int | None:
    stripped = raw_output.strip()
    if not stripped:
        return None

    try:
        parsed = json.loads(stripped)
    except json.JSONDecodeError:
        parsed = None

    if isinstance(parsed, dict):
        candidate_value = parsed.get("food_code")
        if candidate_value is None:
            candidate_value = parsed.get("ingredient_code")
        if candidate_value is not None:
            match = FNDDS_CODE_RE.search(str(candidate_value))
            if match:
                return int(match.group(0))

    match = FNDDS_CODE_RE.search(stripped)
    if match:
        return int(match.group(0))
    return None


def _generate_candidate_choice(
    food_name: str,
    characteristics: dict[str, Any] | None,
    candidates: list[FnddsCandidate],
    model: str,
) -> str:
    client = _gemini_client()
    prompt = _candidate_prompt(food_name, characteristics, candidates)
    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.1,
            response_mime_type="application/json",
            system_instruction=(
                "You map a Zorgo ingredient name onto the closest matching USDA FNDDS food-table row. "
                "Return only one valid food_code from the provided candidate list."
            ),
        ),
    )
    return _response_text(response)


def _retry_invalid_code(
    raw_output: str,
    candidates: list[FnddsCandidate],
    model: str,
) -> int | None:
    client = _gemini_client()
    allowed_codes = ", ".join(str(candidate.food_code) for candidate in candidates)
    retry_prompt = (
        "The previous answer did not resolve to a valid FNDDS food code.\n"
        f"Previous answer: {raw_output!r}\n"
        f"Return exactly one numeric code from this list: {allowed_codes}"
    )
    response = client.models.generate_content(
        model=model,
        contents=retry_prompt,
        config=types.GenerateContentConfig(
            temperature=0.0,
            system_instruction="Return exactly one numeric food code and nothing else.",
        ),
    )
    return _extract_code_from_llm_output(_response_text(response))


def embed_ingredient_in_fndds(
    food_name: str,
    *,
    characteristics: dict[str, Any] | None = None,
    candidate_limit: int = DEFAULT_CANDIDATE_LIMIT,
    model: str = DEFAULT_GEMINI_MODEL,
) -> int:
    """Return the validated FNDDS food_code for the best matching FNDDS table row."""

    normalized_food_name = food_name.strip()
    if not normalized_food_name:
        raise ValueError("food_name must be a non-empty string.")

    candidates = _shortlist_candidates(
        normalized_food_name,
        characteristics=characteristics,
        candidate_limit=candidate_limit,
    )
    if not candidates:
        raise ValueError("No FNDDS candidates were available for matching.")

    catalog = _fndds_food_catalog()
    raw_output = _generate_candidate_choice(
        normalized_food_name,
        characteristics=characteristics,
        candidates=candidates,
        model=model,
    )
    food_code = _extract_code_from_llm_output(raw_output)

    if food_code not in catalog:
        food_code = _retry_invalid_code(raw_output, candidates, model=model)

    if food_code not in catalog:
        raise ValueError(
            "Gemini did not return a valid FNDDS food code from the local CSV catalog."
        )

    return food_code
