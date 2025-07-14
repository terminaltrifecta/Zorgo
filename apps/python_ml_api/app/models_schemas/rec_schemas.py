# apps/python_ml_api/app/models_schemas/rec_schemas.py
from pydantic import BaseModel, Field
from typing import List, Any, Union

class RecommendedItem(BaseModel):
    item_id: Union[str, int] # Supabase IDs can be int or str (UUID)
    score: float = Field(..., example=0.875)

class RecommendationResponse(BaseModel):
    user_id: Union[str, int]
    recommendations: List[RecommendedItem]
    message: str | None = None

class SwipeRequest(BaseModel):
    user_id: Union[str, int]
    item_id: Union[str, int]
    action: str = Field(..., pattern="^(like|dislike)$") # Ensures action is 'like' or 'dislike'

class SwipeResponse(BaseModel):
    status: str
    user_id: Union[str, int]
    updated_profile_snippet: List[float] | None = None # For debugging
