"""Phone-number based endpoints that wrap the unified dual-ML API.

Allows the kiosk (which authenticates users by phone number) to use the
same ML engine without knowing / caring about the internal UUID that
identifies a user in the DB.
"""
from typing import List, Optional, Dict
from datetime import datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
import logging
import json

from ml.user_lookup_service import user_lookup
from ml.unified_dual_ml_system import unified_ml_api

logger = logging.getLogger(__name__)

router = APIRouter()

# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------
class PhoneContextModel(BaseModel):
    mood_score: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    health_conscious: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    social_dining: Optional[float] = Field(0.0, ge=0.0, le=1.0)
    time_constraint: Optional[float] = Field(0.5, ge=0.0, le=1.0)

class PhoneFeedbackRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    item_id: int
    franchise_id: int
    liked: bool
    context: Optional[PhoneContextModel] = None

class PhoneRecommendationRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int
    context: Optional[PhoneContextModel] = None
    exclude_items: Optional[List[int]] = []
    top_k: Optional[int] = Field(10, ge=1, le=50)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
async def get_user_id(phone_number: str) -> str:
    """Return canonical user_id for a phone number, creating the user if needed."""
    try:
        info = await user_lookup.get_or_create_user(phone_number)
        return info["user_id"]
    except Exception as e:
        logger.error("Phone→user lookup failed: %s", e, exc_info=True)
        raise HTTPException(500, "Failed to resolve phone number")

# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@router.post("/feedback", summary="Record feedback (phone auth)")
async def record_feedback(req: PhoneFeedbackRequest):
    user_id = await get_user_id(req.phone_number)
    ctx = req.context.dict() if req.context else {}
    try:
        result = await unified_ml_api.record_feedback(
            user_identifier=user_id,
            item_id=req.item_id,
            liked=req.liked,
            context=ctx,
        )
        return {"user_id": user_id, **result}
    except Exception as e:
        logger.error("Error recording feedback: %s", e, exc_info=True)
        raise HTTPException(500, str(e))


@router.post("/recommendations", summary="Get recommendations (phone auth)")
async def get_recommendations(req: PhoneRecommendationRequest):
    user_id = await get_user_id(req.phone_number)
    ctx = req.context.dict() if req.context else None
    try:
        result = await unified_ml_api.get_recommendations(
            user_identifier=user_id,
            context=ctx,
            exclude_items=req.exclude_items,
            top_k=req.top_k,
        )
        return {"user_id": user_id, **result}
    except Exception as e:
        logger.error("Error generating recs: %s", e, exc_info=True)
        raise HTTPException(500, str(e))

# ---------------------------------------------------------------------------
# NEW ENDPOINT: get-or-create-user
# ---------------------------------------------------------------------------
@router.post("/get-or-create-user", summary="Get or create user by phone number")
async def get_or_create_user(phone_number: str):
    """Return a canonical user_id for the phone number, creating user + default vector if needed."""
    info = await get_user_id(phone_number)  # This already creates if needed
    # get_user_id returns the user_id string only; we need full info from user_lookup
    try:
        details = await user_lookup.get_or_create_user(phone_number)
        return details
    except Exception as e:
        logger.error("Failed to get/create user: %s", e, exc_info=True)
        raise HTTPException(500, "Failed to get or create user") 