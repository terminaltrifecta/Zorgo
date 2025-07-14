# apps/python_ml_api/app/routers/recommendation_routers.py
from fastapi import APIRouter, HTTPException, Depends, Query
from typing import List, Optional

from ml.vector_database_adapter import vector_db
from ml.upstash_redis_cache import upstash_cache  # Use Upstash cache (optional)
from ..models import (
    InteractionRequest,
    InteractionResponse,
    RecommendationResponse,
    TasteCloudResponse,
    TasteCloud
)

router = APIRouter()

# Use the global cache instance (may be None if not configured)
redis_cache = upstash_cache

# Dependency to ensure the database connection is available
async def get_db():
    if not vector_db.pg_connection or vector_db.pg_connection.is_closed():
        await vector_db.connect()
    return vector_db

@router.post("/interactions", response_model=InteractionResponse)
async def record_interaction(
    interaction: InteractionRequest,
    db: vector_db = Depends(get_db)
):
    """
    Records a user interaction (e.g., like, purchase) and updates the user's
    taste profile by calling the master database function. This is the primary
    entrypoint for new data into the recommendation system.
    """
    valid_types = ['like', 'dislike', 'purchase', 'view', 'swipe_like', 'swipe_pass', 'order']
    if interaction.interaction_type not in valid_types:
        raise HTTPException(status_code=400, detail=f"Invalid interaction_type. Must be one of: {valid_types}")

    try:
        affected_cloud_id = await db.update_user_profile_from_interaction(
            customer_id=interaction.customer_id,
            item_id=interaction.item_id,
            interaction_type=interaction.interaction_type
        )
        message = f"Interaction recorded for customer {interaction.customer_id} with item {interaction.item_id}."
        if affected_cloud_id:
            message += f" Taste cloud {affected_cloud_id} was updated or created."
        else:
            message += " No specific taste cloud was updated (e.g., item has no vector, or it was a dislike)."
            
        return {
                "status": "success",
                "message": message,
                "affected_cloud_id": affected_cloud_id
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error processing interaction: {str(e)}")


@router.get("/users/{user_id}/clouds", response_model=TasteCloudResponse)
async def list_user_clouds(user_id: str, db: vector_db = Depends(get_db)):
    """
    Returns all the distinct taste clouds that have been formed for a given user.
    This allows the UI to show, for example, that a user has separate tastes
    for "Spicy Tuna Rolls" and "Ribeye Steaks".
    """
    clouds_data = await db.list_taste_clouds(user_id)
    if not clouds_data:
        return {"user_id": user_id, "clouds": []}
    
    # We need to adapt the dictionary from the DB to match the Pydantic model
    adapted_clouds = [
        {
            "cloud_id": c["cloud_id"],
            "label": c.get("label") or c.get("cloud_name"), # Handle both possible keys
            "interaction_ct": c["interaction_ct"],
            "created_at": c["created_at"],
            "updated_at": c["updated_at"]
        } for c in clouds_data
    ]
    return {"user_id": user_id, "clouds": adapted_clouds}


@router.get("/recommendations/{user_id}", response_model=RecommendationResponse)
async def get_recommendations_for_user(
    user_id: str,
    limit: int = 10,
    cloud_id: Optional[int] = Query(None, description="Specify a taste cloud ID to get recommendations for that specific taste."),
    db: vector_db = Depends(get_db)
):
    """
    Gets item recommendations for a user. This endpoint is cached for 5 minutes
    to improve performance and reduce database load.
    """
    # --- Caching Layer ---
    cache_key = f"api_recs:upstash:{user_id}:{cloud_id}:{limit}"
    cached_response = None
    if redis_cache:
        cached_response = await redis_cache.get_api_response(cache_key)
        if cached_response:
            return cached_response
    # --- End Caching Layer ---
    
    target_cloud_id = cloud_id

    if not target_cloud_id:
        clouds = await db.list_taste_clouds(user_id)
        if not clouds:
            # Bypass taste clouds - return popular items for new users
            try:
                from ml.recommendation_service import recommendation_service
                recs = recommendation_service._get_popular_items(limit, [])
                response_data = {"user_id": user_id, "cloud_id": None, "recommendations": recs}
                
                # Cache the popular items response
                if redis_cache:
                    await redis_cache.cache_api_response(cache_key, response_data, ttl=300)
                
                return response_data
            except Exception as e:
                # Fallback to basic popular items
                recs = [
                    {"item_id": 1, "item_name": "Popular Item 1", "similarity_score": 0.9},
                    {"item_id": 2, "item_name": "Popular Item 2", "similarity_score": 0.8},
                    {"item_id": 3, "item_name": "Popular Item 3", "similarity_score": 0.7}
                ][:limit]
                response_data = {"user_id": user_id, "cloud_id": None, "recommendations": recs}
                return response_data
        strongest_cloud = max(clouds, key=lambda c: c['interaction_ct'])
        target_cloud_id = strongest_cloud['cloud_id']

    recs = await db.get_cloud_recommendations(target_cloud_id, limit)
    
    response_data = {"user_id": user_id, "cloud_id": target_cloud_id, "recommendations": recs or []}

    # --- Caching Layer ---
    if redis_cache:
        await redis_cache.cache_api_response(cache_key, response_data, ttl=300) # Cache for 5 minutes
    # --- End Caching Layer ---

    return response_data

