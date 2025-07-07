from pydantic import BaseModel
from typing import List, Optional

class InteractionRequest(BaseModel):
    customer_id: str
    item_id: int
    interaction_type: str # e.g., 'like', 'dislike', 'purchase'

class InteractionResponse(BaseModel):
    status: str
    message: str
    affected_cloud_id: Optional[int] = None

class Recommendation(BaseModel):
    item_id: int
    item_name: str
    description: Optional[str] = None
    similarity_score: float

class RecommendationResponse(BaseModel):
    user_id: Optional[str] = None
    cloud_id: Optional[int] = None
    recommendations: List[Recommendation]

class TasteCloud(BaseModel):
    cloud_id: int
    label: Optional[str] = None
    interaction_ct: int
    created_at: str
    updated_at: str

class TasteCloudResponse(BaseModel):
    user_id: str
    clouds: List[TasteCloud] 