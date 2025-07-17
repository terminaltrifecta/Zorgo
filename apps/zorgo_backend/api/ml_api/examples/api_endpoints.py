"""
Example API Endpoints for Vector ML System
Shows how to use phone number lookup for recommendations
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import logging

from ml.user_lookup_service import user_lookup_service

app = FastAPI(title="Zorgo Vector ML API")
logger = logging.getLogger(__name__)

# ==========================================
# REQUEST/RESPONSE MODELS
# ==========================================

class RecommendationRequest(BaseModel):
    phone_number: str
    limit: Optional[int] = 10

class InteractionRequest(BaseModel):
    phone_number: str
    item_id: int
    liked: bool

class RecommendationResponse(BaseModel):
    item_id: int
    item_name: str
    similarity_score: float
    molecular_match: float
    semantic_match: float
    confidence: float

class UserStatsResponse(BaseModel):
    found: bool
    user_id: Optional[str] = None
    phone_number: Optional[str] = None
    total_interactions: Optional[int] = None
    confidence_score: Optional[float] = None
    personalities_count: Optional[int] = None

# ==========================================
# MAIN API ENDPOINTS
# ==========================================

@app.post("/recommendations", response_model=List[RecommendationResponse])
async def get_recommendations(request: RecommendationRequest):
    """
    🎯 MAIN ENDPOINT: Get personalized recommendations for a phone number
    
    Input: {"phone_number": "123-456-7890", "limit": 10}
    Output: List of recommended menu items with similarity scores
    """
    try:
        # This is literally all you need!
        recommendations = await user_lookup_service.get_recommendations_for_phone(
            phone_number=request.phone_number,
            limit=request.limit
        )
        
        # Convert to response format
        return [
            RecommendationResponse(
                item_id=rec.item_id,
                item_name=rec.item_name,
                similarity_score=rec.similarity_score,
                molecular_match=rec.molecular_match,
                semantic_match=rec.semantic_match,
                confidence=rec.confidence
            )
            for rec in recommendations
        ]
        
    except Exception as e:
        logger.error(f"Error getting recommendations: {e}")
        raise HTTPException(status_code=500, detail="Failed to get recommendations")

@app.post("/interaction")
async def record_interaction(request: InteractionRequest):
    """
    📝 Record user interaction (like/dislike) and update their taste vector
    
    Input: {"phone_number": "123-456-7890", "item_id": 123, "liked": true}
    Output: Success confirmation
    """
    try:
        success = await user_lookup_service.record_interaction_for_phone(
            phone_number=request.phone_number,
            item_id=request.item_id,
            liked=request.liked
        )
        
        if success:
            return {"success": True, "message": "Interaction recorded and vector updated"}
        else:
            raise HTTPException(status_code=400, detail="Failed to record interaction")
            
    except Exception as e:
        logger.error(f"Error recording interaction: {e}")
        raise HTTPException(status_code=500, detail="Failed to record interaction")

@app.get("/user/{phone_number}/stats", response_model=UserStatsResponse)
async def get_user_stats(phone_number: str):
    """
    📊 Get user statistics and vector confidence
    
    Shows how much data we have for this user
    """
    try:
        stats = await user_lookup_service.get_user_stats(phone_number)
        return UserStatsResponse(**stats)
        
    except Exception as e:
        logger.error(f"Error getting user stats: {e}")
        raise HTTPException(status_code=500, detail="Failed to get user stats")

# ==========================================
# UTILITY ENDPOINTS
# ==========================================

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "system": "vector-ml"}

@app.post("/user/{phone_number}/reset")
async def reset_user_vector(phone_number: str):
    """Reset user's taste vector to default (for testing)"""
    try:
        # Delete existing user
        user = await user_lookup_service.get_user_by_phone(phone_number)
        if user:
            # This would require a delete method - implement if needed
            pass
        
        # Create new user with default vector
        new_user = await user_lookup_service.create_new_user(phone_number)
        
        return {
            "success": True, 
            "message": f"Reset user vector for {phone_number}",
            "user_id": new_user.user_id
        }
        
    except Exception as e:
        logger.error(f"Error resetting user: {e}")
        raise HTTPException(status_code=500, detail="Failed to reset user")

# ==========================================
# EXAMPLE USAGE IN CODE
# ==========================================

"""
EXAMPLE API CALLS:

1. Get recommendations for a phone number:
POST /recommendations
{
    "phone_number": "555-123-4567",
    "limit": 5
}

Response:
[
    {
        "item_id": 123,
        "item_name": "Carne Asada Taco",
        "similarity_score": 0.89,
        "molecular_match": 0.85,
        "semantic_match": 0.92,
        "confidence": 89.0
    },
    ...
]

2. Record a user interaction:
POST /interaction
{
    "phone_number": "555-123-4567",
    "item_id": 123,
    "liked": true
}

Response:
{
    "success": true,
    "message": "Interaction recorded and vector updated"
}

3. Get user stats:
GET /user/555-123-4567/stats

Response:
{
    "found": true,
    "user_id": "phone_5551234567",
    "phone_number": "5551234567",
    "total_interactions": 15,
    "confidence_score": 0.75,
    "personalities_count": 2
}
"""

# ==========================================
# INTEGRATION WITH YOUR EXISTING SYSTEM
# ==========================================

async def example_integration():
    """
    Example of how to integrate with your existing Zorgo system
    """
    
    # 1. User opens app, you have their phone number
    phone_number = "555-123-4567"
    
    # 2. Get personalized recommendations
    recommendations = await user_lookup_service.get_recommendations_for_phone(
        phone_number=phone_number,
        limit=10
    )
    
    # 3. Show recommendations in your UI
    for rec in recommendations:
        print(f"Recommend: {rec.item_name} (confidence: {rec.confidence}%)")
    
    # 4. User swipes right (likes) on an item
    item_id = recommendations[0].item_id
    await user_lookup_service.record_interaction_for_phone(
        phone_number=phone_number,
        item_id=item_id,
        liked=True
    )
    
    # 5. Their vector is automatically updated for next time!
    print("✅ User's taste vector updated based on their preference!")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 