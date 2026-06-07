# Simple version of the ML API for testing
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Any, List, Optional, Dict
import json
import logging
import os
from io import BytesIO
from pathlib import Path
from datetime import datetime, timezone

from dotenv import load_dotenv

from PIL import Image

from app.core.supabase_client import get_supabase_client
from app.services.image_processing_pipeline import process_and_store_item_image


# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

_RECOMMENDATION_ARTIFACTS_32 = None
_RECOMMENDATION_CHECKPOINT_PATH: Path | None = None
_COMPONENT_RECOMMENDATION_ARTIFACTS_32 = None
_COMPONENT_RECOMMENDATION_ARTIFACTS_128 = None
_COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_32: Path | None = None
_COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_128: Path | None = None


def _recommendation_modules():
    try:
        import torch  # noqa: F401
    except ModuleNotFoundError as exc:
        raise RuntimeError(
            "PyTorch is required for the 32D recommendation service. "
            "Install apps/zorgo_backend/api/ml_api/requirements.txt into the ml_api virtualenv."
        ) from exc

    from app.recommendation.userspace_embedding_32_dimensions.recommend_saved_model_32 import (
        load_saved_model_artifacts_32,
        recommend_top_items_32,
    )
    from app.recommendation.userspace_embedding_32_dimensions.run_saved_model_32 import (
        DEFAULT_CHECKPOINT_PATH,
    )

    return load_saved_model_artifacts_32, recommend_top_items_32, Path(DEFAULT_CHECKPOINT_PATH)


def _get_recommendation_artifacts_32():
    global _RECOMMENDATION_ARTIFACTS_32
    global _RECOMMENDATION_CHECKPOINT_PATH

    if _RECOMMENDATION_ARTIFACTS_32 is None:
        load_saved_model_artifacts_32, _, checkpoint_path = _recommendation_modules()
        _RECOMMENDATION_ARTIFACTS_32 = load_saved_model_artifacts_32()
        _RECOMMENDATION_CHECKPOINT_PATH = checkpoint_path

    return _RECOMMENDATION_ARTIFACTS_32


def _checkpoint_version(checkpoint_path: Path | None) -> str | None:
    if checkpoint_path is None or not checkpoint_path.exists():
        return None
    return datetime.fromtimestamp(
        checkpoint_path.stat().st_mtime, tz=timezone.utc
    ).isoformat().replace("+00:00", "Z")


def _recommendation_metadata(*, location_id: int) -> dict:
    artifacts = _get_recommendation_artifacts_32()
    checkpoint_path = _RECOMMENDATION_CHECKPOINT_PATH

    return {
        "model": "32d",
        "embedding_dim": int(artifacts.config.embedding_dim),
        "checkpoint_path": str(checkpoint_path) if checkpoint_path else None,
        "checkpoint_name": checkpoint_path.name if checkpoint_path else None,
        "checkpoint_version": _checkpoint_version(checkpoint_path),
        "scorer": "userspace_embedding_32_dimensions",
        "served_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "location_id": location_id,
    }


def _component_recommendation_modules_32():
    try:
        import torch  # noqa: F401
    except ModuleNotFoundError as exc:
        raise RuntimeError(
            "PyTorch is required for the 32D component recommendation service. "
            "Install apps/zorgo_backend/api/ml_api/requirements.txt into the ml_api virtualenv."
        ) from exc

    from app.recommendation.component_recs.component_recs_32 import (
        load_saved_model_artifacts_32,
        recommend_component_customizations_32,
    )
    from app.recommendation.userspace_embedding_32_dimensions.run_saved_model_32 import (
        DEFAULT_CHECKPOINT_PATH,
    )

    return load_saved_model_artifacts_32, recommend_component_customizations_32, Path(DEFAULT_CHECKPOINT_PATH)


def _component_recommendation_modules_128():
    try:
        import torch  # noqa: F401
    except ModuleNotFoundError as exc:
        raise RuntimeError(
            "PyTorch is required for the 128D component recommendation service. "
            "Install apps/zorgo_backend/api/ml_api/requirements.txt into the ml_api virtualenv."
        ) from exc

    from app.recommendation.component_recs.component_recs_128 import (
        load_saved_model_artifacts_128,
        recommend_component_customizations_128,
    )
    from app.recommendation.userspace_embedding_128_dimensions.run_saved_model_128 import (
        DEFAULT_CHECKPOINT_PATH,
    )

    return load_saved_model_artifacts_128, recommend_component_customizations_128, Path(DEFAULT_CHECKPOINT_PATH)


def _get_component_recommendation_artifacts_32():
    global _COMPONENT_RECOMMENDATION_ARTIFACTS_32
    global _COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_32

    if _COMPONENT_RECOMMENDATION_ARTIFACTS_32 is None:
        from app.run_component_recs_on_startup import load_component_recs_artifacts

        _, _, checkpoint_path = _component_recommendation_modules_32()
        _COMPONENT_RECOMMENDATION_ARTIFACTS_32 = load_component_recs_artifacts(32)
        _COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_32 = checkpoint_path

    return _COMPONENT_RECOMMENDATION_ARTIFACTS_32


def _get_component_recommendation_artifacts_128():
    global _COMPONENT_RECOMMENDATION_ARTIFACTS_128
    global _COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_128

    if _COMPONENT_RECOMMENDATION_ARTIFACTS_128 is None:
        from app.run_component_recs_on_startup import load_component_recs_artifacts

        _, _, checkpoint_path = _component_recommendation_modules_128()
        _COMPONENT_RECOMMENDATION_ARTIFACTS_128 = load_component_recs_artifacts(128)
        _COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_128 = checkpoint_path

    return _COMPONENT_RECOMMENDATION_ARTIFACTS_128


def _component_recommendation_metadata(*, location_id: int, model: str) -> dict:
    if model == "128d":
        artifacts = _get_component_recommendation_artifacts_128()
        checkpoint_path = _COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_128
        scorer = "component_recs_128"
    else:
        artifacts = _get_component_recommendation_artifacts_32()
        checkpoint_path = _COMPONENT_RECOMMENDATION_CHECKPOINT_PATH_32
        scorer = "component_recs_32"

    return {
        "model": model,
        "embedding_dim": int(artifacts.config.embedding_dim),
        "checkpoint_path": str(checkpoint_path) if checkpoint_path else None,
        "checkpoint_name": checkpoint_path.name if checkpoint_path else None,
        "checkpoint_version": _checkpoint_version(checkpoint_path),
        "scorer": scorer,
        "served_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "location_id": location_id,
    }


def _load_runtime_env() -> None:
    """
    Load env vars for local/dev runs.

    Search order keeps ml_api-local overrides first, then falls back to the
    main_service env file which already contains shared Supabase credentials.

    On Railway the app lives at /app (ml_api root); do not assume a fixed
    parents[N] path to the monorepo root.
    """

    here = Path(__file__).resolve()
    ml_api_root = here.parents[1]

    candidate_env_files: list[Path] = [ml_api_root / ".env"]

    for parent in here.parents:
        if (parent / "pnpm-workspace.yaml").is_file():
            candidate_env_files.append(
                parent
                / "apps"
                / "zorgo_backend"
                / "api"
                / "main_service"
                / ".env"
            )
            break

    for env_file in candidate_env_files:
        if env_file.exists():
            load_dotenv(env_file, override=False)


_load_runtime_env()

app = FastAPI(
    title="ZORGO ML API - Simple Version",
    description="Simplified API for testing kiosk integration",
    version="1.0.0",
)

# CORS Configuration
origins = [
    "http://localhost:3000",
    "http://localhost:8081", 
    "http://localhost:19006",
    "http://localhost:19000",
    "http://127.0.0.1:19006",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def warm_component_recommendation_caches() -> None:
    from app.run_component_recs_on_startup import run_component_recs_on_startup

    run_component_recs_on_startup(logger=logger)

# Pydantic models
class PhoneNumberRequest(BaseModel):
    phone_number: str

class PhoneContextModel(BaseModel):
    mood_score: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    health_conscious: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    social_dining: Optional[float] = Field(0.0, ge=0.0, le=1.0)
    time_constraint: Optional[float] = Field(0.5, ge=0.0, le=1.0)

class TinderSwipeRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int = Field(..., description="Franchise ID")
    swipe_data: List[Dict] = Field(..., description="List of swipe interactions")

class PhoneRecommendationRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int = Field(..., description="Franchise ID")
    context: Optional[PhoneContextModel] = None
    exclude_items: Optional[List[int]] = []
    top_k: Optional[int] = Field(10, ge=1, le=50)


class RecommendationRequest(BaseModel):
    user_key: str = Field(..., min_length=1, description="Stable user identifier")
    location_id: int = Field(..., gt=0, description="Location ID used for restaurant-scoped scoring")
    top_k: int = Field(5, ge=1, le=25)
    strategy: str = Field("top_items", description="Only top_items is currently supported")


class ComponentRecommendationRequest(BaseModel):
    customer_id: str | int = Field(..., description="Customer id or resolved user key")
    location_id: int = Field(..., gt=0, description="Location ID used for menu-rule scoping")
    item: int = Field(..., gt=0, description="Item ID to customize")
    current_modifications: Any = Field(default_factory=dict)
    top_k: int = Field(3, ge=1, le=3)
    model: str = Field("32d", description="Component recommender version: 32d or 128d")


class SimultaneousSuggestionsRequest(BaseModel):
    customer_id: str | int = Field(..., description="Customer id or resolved user key")
    location_id: int = Field(..., gt=0, description="Location ID used for menu-rule scoping")
    top_k: int = Field(5, ge=1, le=5)
    component_top_k: int = Field(3, ge=1, le=3)
    current_modifications_by_item: Any = Field(default_factory=dict)
    seed: Optional[int] = None
    include_components: bool = True

# Mock data for testing
MOCK_USERS = {}
MOCK_RECOMMENDATIONS = {
    1: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110],  # Franchise 1
    2: [201, 202, 203, 204, 205, 206, 207, 208, 209, 210],  # Franchise 2
}

MOCK_MENU_ITEMS = {
    101: {"item_id": 101, "name": "Classic Burger", "description": "Beef patty with lettuce, tomato, cheese", "price": 12.99, "category": "Burgers"},
    102: {"item_id": 102, "name": "Chicken Sandwich", "description": "Grilled chicken breast with herbs", "price": 11.99, "category": "Sandwiches"},
    103: {"item_id": 103, "name": "Caesar Salad", "description": "Fresh romaine with caesar dressing", "price": 9.99, "category": "Salads"},
    104: {"item_id": 104, "name": "Fish Tacos", "description": "Fresh fish with cabbage slaw", "price": 13.99, "category": "Tacos"},
    105: {"item_id": 105, "name": "Veggie Bowl", "description": "Mixed vegetables with quinoa", "price": 10.99, "category": "Bowls"},
    106: {"item_id": 106, "name": "BBQ Ribs", "description": "Slow-cooked ribs with BBQ sauce", "price": 18.99, "category": "Mains"},
    107: {"item_id": 107, "name": "Pasta Primavera", "description": "Fresh pasta with seasonal vegetables", "price": 14.99, "category": "Pasta"},
    108: {"item_id": 108, "name": "Grilled Salmon", "description": "Atlantic salmon with lemon herb butter", "price": 19.99, "category": "Seafood"},
    109: {"item_id": 109, "name": "Margherita Pizza", "description": "Fresh mozzarella, basil, tomato sauce", "price": 15.99, "category": "Pizza"},
    110: {"item_id": 110, "name": "Chocolate Cake", "description": "Rich chocolate cake with frosting", "price": 7.99, "category": "Desserts"},
}

@app.post("/api/v1/image/process")
async def process_menu_item_image(
    base_item_id: int,
    file: UploadFile = File(...),
):
    from fastapi.responses import JSONResponse
    import traceback

    try:
        raw_bytes = await file.read()
        await file.close()

        if not raw_bytes:
            raise HTTPException(status_code=400, detail="Empty image upload")

        bucket, path = process_and_store_item_image(
            raw_bytes,
            base_item_id=base_item_id,
        )

        return JSONResponse(
            content={
                "status": "success",
                "base_item_id": base_item_id,
                "bucket": str(bucket),
                "path": str(path),
            },
            status_code=200,
        )
    except HTTPException:
        raise
    except Exception as e:
        # log full traceback for debugging
        logger.error(f"Image processing error: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/", tags=["Root"])
async def read_root():
    return {
        "message": "ZORGO ML API - Simple Version",
        "status": "running",
        "endpoints": [
            "POST /recommendations",
            "POST /simultaneous-suggestions-and-component-edits",
            "POST /api/v2/phone/initialize-user",
            "POST /api/v2/phone/tinder-swipe", 
            "POST /api/v2/phone/get-recommended-items",
            "GET /health"
        ]
    }

@app.get("/health", tags=["Health"])
async def health_check():
    import time

    checks: dict[str, dict] = {}
    any_critical_failed = False
    any_info_failed = False

    # Critical: Supabase Storage
    t0 = time.monotonic()
    try:
        client = get_supabase_client()
        if client is None:
            raise RuntimeError("Supabase client not configured (missing SUPABASE_URL / key)")
        client.storage.from_("product-images").list()
        checks["supabase_storage"] = {"ok": True, "latencyMs": round((time.monotonic() - t0) * 1000)}
    except Exception as e:
        checks["supabase_storage"] = {
            "ok": False,
            "latencyMs": round((time.monotonic() - t0) * 1000),
            "error": str(e),
        }
        any_critical_failed = True

    # Informational: Gemini API key
    if os.environ.get("GEMINI_API_KEY"):
        checks["gemini_key"] = {"ok": True}
    else:
        checks["gemini_key"] = {"ok": False, "error": "missing: GEMINI_API_KEY"}
        any_info_failed = True

    if any_critical_failed:
        status_label = "unhealthy"
    elif any_info_failed:
        status_label = "degraded"
    else:
        status_label = "healthy"

    from fastapi.responses import JSONResponse

    return JSONResponse(
        status_code=503 if any_critical_failed else 200,
        content={
            "status": status_label,
            "service": "ml-api",
            "timestamp": __import__("datetime").datetime.utcnow().isoformat() + "Z",
            "environment": os.environ.get("PYTHON_ENV", "development"),
            "checks": checks,
        },
    )


@app.post("/recommendations", summary="Score item recommendations")
async def get_recommendations(req: RecommendationRequest):
    if req.strategy != "top_items":
        raise HTTPException(
            status_code=400,
            detail="Only the top_items recommendation strategy is currently supported",
        )

    try:
        _, recommend_top_items_32, _ = _recommendation_modules()
        artifacts = _get_recommendation_artifacts_32()
        metadata = _recommendation_metadata(location_id=req.location_id)
        checkpoint_version = metadata.get("checkpoint_version")

        recommendation_rows = recommend_top_items_32(
            user_key=req.user_key,
            restaurant_id=req.location_id,
            top_k=req.top_k,
            artifacts=artifacts,
        )

        recommendations = [
            {
                **row,
                "model": metadata["model"],
                "checkpoint_version": checkpoint_version,
            }
            for row in recommendation_rows
        ]

        return {
            "recommendations": recommendations,
            "strategy": req.strategy,
            "metadata": metadata,
        }
    except KeyError as exc:
        if "Unknown user key" in str(exc):
            return {
                "recommendations": [],
                "strategy": req.strategy,
                "metadata": _recommendation_metadata(location_id=req.location_id),
            }
        raise
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Recommendation scoring error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/component-recommendations/32", summary="Score 32D component recommendations")
async def get_component_recommendations_32(req: ComponentRecommendationRequest):
    try:
        _, recommend_component_customizations_32, _ = _component_recommendation_modules_32()
        artifacts = _get_component_recommendation_artifacts_32()
        metadata = _component_recommendation_metadata(location_id=req.location_id, model="32d")
        checkpoint_version = metadata.get("checkpoint_version")

        recommendation_rows = recommend_component_customizations_32(
            customer_id=req.customer_id,
            location_id=req.location_id,
            item=req.item,
            current_modifications=req.current_modifications,
            top_k=req.top_k,
            artifacts=artifacts,
        )

        recommendations = [
            {
                **row,
                "model": metadata["model"],
                "checkpoint_version": checkpoint_version,
            }
            for row in recommendation_rows
        ]

        return {
            "status": "success",
            "model": metadata["model"],
            "customer_id": req.customer_id,
            "location_id": req.location_id,
            "item_id": req.item,
            "top_k": req.top_k,
            "recommendations": recommendations,
            "metadata": metadata,
            "error": None,
        }
    except KeyError as exc:
        if "Unknown user key" in str(exc) or "Unknown item id" in str(exc):
            return {
                "status": "success",
                "model": "32d",
                "customer_id": req.customer_id,
                "location_id": req.location_id,
                "item_id": req.item,
                "top_k": req.top_k,
                "recommendations": [],
                "metadata": _component_recommendation_metadata(location_id=req.location_id, model="32d"),
                "error": None,
            }
        raise
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("32D component recommendation scoring error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/component-recommendations/128", summary="Score 128D component recommendations")
async def get_component_recommendations_128(req: ComponentRecommendationRequest):
    try:
        _, recommend_component_customizations_128, _ = _component_recommendation_modules_128()
        artifacts = _get_component_recommendation_artifacts_128()
        metadata = _component_recommendation_metadata(location_id=req.location_id, model="128d")
        checkpoint_version = metadata.get("checkpoint_version")

        recommendation_rows = recommend_component_customizations_128(
            customer_id=req.customer_id,
            location_id=req.location_id,
            item=req.item,
            current_modifications=req.current_modifications,
            top_k=req.top_k,
            artifacts=artifacts,
        )

        recommendations = [
            {
                **row,
                "model": metadata["model"],
                "checkpoint_version": checkpoint_version,
            }
            for row in recommendation_rows
        ]

        return {
            "status": "success",
            "model": metadata["model"],
            "customer_id": req.customer_id,
            "location_id": req.location_id,
            "item_id": req.item,
            "top_k": req.top_k,
            "recommendations": recommendations,
            "metadata": metadata,
            "error": None,
        }
    except KeyError as exc:
        if "Unknown user key" in str(exc) or "Unknown item id" in str(exc):
            return {
                "status": "success",
                "model": "128d",
                "customer_id": req.customer_id,
                "location_id": req.location_id,
                "item_id": req.item,
                "top_k": req.top_k,
                "recommendations": [],
                "metadata": _component_recommendation_metadata(location_id=req.location_id, model="128d"),
                "error": None,
            }
        raise
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("128D component recommendation scoring error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@app.post(
    "/simultaneous-suggestions-and-component-edits",
    summary="Score item suggestions with positive component edits",
)
async def get_simultaneous_suggestions_and_component_edits(req: SimultaneousSuggestionsRequest):
    try:
        from app.recommendation.simultaneous_suggestions_and_component_edits import (
            simultaneous_suggestions_and_component_edits,
        )

        result = simultaneous_suggestions_and_component_edits(
            customer_id=req.customer_id,
            location_id=req.location_id,
            top_k=req.top_k,
            component_top_k=req.component_top_k,
            current_modifications_by_item=req.current_modifications_by_item,
            seed=req.seed,
            include_components=req.include_components,
        )
        compact_size = len(json.dumps(result, separators=(",", ":")).encode("utf-8"))
        result.setdefault("metadata", {})["estimated_response_bytes"] = compact_size
        return result
    except KeyError as exc:
        if "Unknown user key" in str(exc):
            empty_result = {
                "status": "success",
                "foodspace_dim": os.environ.get("FOODSPACE_DIM", "32"),
                "customer_id": req.customer_id,
                "location_id": req.location_id,
                "top_k": req.top_k,
                "component_top_k": req.component_top_k,
                "recommendations": {"top": [], "discover": [], "common": []},
                "items": [],
                "metadata": {
                    "response_style": "compact",
                    "estimated_response_bytes": 0,
                },
                "error": None,
            }
            return empty_result
        raise
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Simultaneous recommendation scoring error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))

@app.post("/api/v2/phone/initialize-user", summary="Initialize user by phone number")
async def initialize_user(req: PhoneNumberRequest):
    """Initialize a user in the system."""
    try:
        user_id = f"user_{req.phone_number}"
        
        # Store user in mock data
        MOCK_USERS[req.phone_number] = {
            "user_id": user_id,
            "phone_number": req.phone_number,
            "preferences": [],
            "swipe_count": 0
        }
        
        logger.info(f"Initialized user: {req.phone_number}")
        
        return {
            "status": "success",
            "user_id": user_id,
            "phone_number": req.phone_number,
            "recommendations_available": True,
            "message": "User initialized successfully"
        }
        
    except Exception as e:
        logger.error(f"Error initializing user: {e}")
        raise HTTPException(500, f"Error initializing user: {str(e)}")

@app.post("/api/v2/phone/tinder-swipe", summary="Process tinder swipe interactions")
async def process_tinder_swipe(req: TinderSwipeRequest):
    """Process tinder swipe interactions to update user preferences."""
    try:
        if req.phone_number not in MOCK_USERS:
            # Initialize user if not exists
            MOCK_USERS[req.phone_number] = {
                "user_id": f"user_{req.phone_number}",
                "phone_number": req.phone_number,
                "preferences": [],
                "swipe_count": 0
            }
        
        user = MOCK_USERS[req.phone_number]
        processed_swipes = 0
        
        for swipe in req.swipe_data:
            # Process each swipe
            preference = {
                "item_id": swipe['item_id'],
                "liked": swipe['liked'],
                "context": swipe.get('context', {})
            }
            user['preferences'].append(preference)
            processed_swipes += 1
        
        user['swipe_count'] += processed_swipes
        
        logger.info(f"Processed {processed_swipes} swipes for user {req.phone_number}")
        
        return {
            "status": "success",
            "user_id": user['user_id'],
            "processed_swipes": processed_swipes,
            "total_swipes": user['swipe_count'],
            "message": f"Successfully processed {processed_swipes} tinder swipe interactions"
        }
        
    except Exception as e:
        logger.error(f"Error processing tinder swipe: {e}")
        raise HTTPException(500, f"Error processing tinder swipe: {str(e)}")

@app.post("/api/v2/phone/get-recommended-items", summary="Get recommended menu items")
async def get_recommended_items(req: PhoneRecommendationRequest):
    """Get personalized menu item recommendations."""
    try:
        if req.phone_number not in MOCK_USERS:
            # Initialize user if not exists
            MOCK_USERS[req.phone_number] = {
                "user_id": f"user_{req.phone_number}",
                "phone_number": req.phone_number,
                "preferences": [],
                "swipe_count": 0
            }
        
        user = MOCK_USERS[req.phone_number]
        
        # Get mock recommendations for franchise
        item_ids = MOCK_RECOMMENDATIONS.get(req.franchise_id, [101, 102, 103, 104, 105])
        
        # If user has preferences, modify recommendations slightly
        if user['preferences']:
            liked_items = [p['item_id'] for p in user['preferences'] if p['liked']]
            if liked_items:
                # Add some of the liked items back to recommendations
                item_ids = liked_items[:3] + item_ids[:7]
        
        # Limit to requested count and exclude items
        item_ids = [item_id for item_id in item_ids if item_id not in req.exclude_items]
        item_ids = item_ids[:req.top_k]
        
        # Build recommended items with details
        recommended_items = []
        for item_id in item_ids:
            if item_id in MOCK_MENU_ITEMS:
                item = MOCK_MENU_ITEMS[item_id].copy()
                item["recommendation_score"] = 0.95
                item["is_available"] = True
                item["image_url"] = f"https://example.com/images/{item_id}.jpg"
                item["nutritional_info"] = {"calories": 350, "protein": "20g"}
                recommended_items.append(item)
        
        return {
            "status": "success",
            "phone_number": req.phone_number,
            "user_id": user['user_id'],
            "franchise_id": req.franchise_id,
            "recommended_items": recommended_items,
            "total_recommendations": len(recommended_items),
            "source": "mock_ml",
            "user_swipe_count": user['swipe_count']
        }
        
    except Exception as e:
        logger.error(f"Error getting recommended items: {e}")
        raise HTTPException(500, f"Error getting recommended items: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
