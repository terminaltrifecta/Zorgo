# apps/python_ml_api/app/routers/recommendations_router.py
from fastapi import APIRouter, HTTPException, Depends
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from ml.vector_database_adapter import vector_db

# Placeholder for ML data cache - in a real app, you'd get this via dependency injection or a service class
from ml.embedding_generator import ML_DATA_CACHE
# from ..services.recommendation_service import RecommendationService # Example service
# from ..models_schemas.rec_schemas import RecommendationRequest, RecommendationResponse # Example Pydantic models

router = APIRouter()

# This is where you would inject your RecommendationService
# def get_recommendation_service():
#     return RecommendationService(ml_data_cache=ML_DATA_CACHE)


@router.get("/{user_id}")
async def get_recommendations_for_user(
    user_id: str | int,
    # rec_service: RecommendationService = Depends(get_recommendation_service) # Example with DI
    limit: int = 10
):
    """
    Generates recommendations for a given user_id.
    This is a more structured version of the demo endpoint.
    """
    item_vectors_dict = ML_DATA_CACHE.get("item_vectors")
    user_profiles_dict = ML_DATA_CACHE.get("user_profile_vectors")
    # In a real app, also get user's interaction history to filter seen items

    if not item_vectors_dict:
        raise HTTPException(status_code=503, detail="Item vectors not loaded.")

    user_id_key = user_id # Assume type matches or add conversion logic
    user_profile_vector = None
    if user_profiles_dict:
        user_profile_vector = user_profiles_dict.get(user_id_key)

    if user_profile_vector is None:
        # Advanced cold start: could use popular items, or stereotype based on initial swipes
        # For now, using average of item vectors as a simple fallback
        print(f"User {user_id_key} profile not found. Using average item vector for cold start.")
        all_item_vecs_list = list(item_vectors_dict.values())
        if not all_item_vecs_list:
             raise HTTPException(status_code=503, detail="No item vectors for cold start.")
        user_profile_vector = np.mean(all_item_vecs_list, axis=0)

    item_ids_list = list(item_vectors_dict.keys())
    all_items_matrix = np.array(list(item_vectors_dict.values()))
    
    if user_profile_vector.ndim == 1:
        user_profile_vector_reshaped = user_profile_vector.reshape(1, -1)
    else:
        user_profile_vector_reshaped = user_profile_vector # If already 2D

    if all_items_matrix.shape[0] == 0:
        return {"user_id": user_id, "recommended_item_ids": [], "message": "No items available to recommend."}

    similarities = cosine_similarity(user_profile_vector_reshaped, all_items_matrix)
    
    # Get top N recommendations, excluding items already interacted with (TODO)
    sorted_indices = np.argsort(similarities[0])[::-1] 
    
    recommended_items = []
    # In a real app, fetch user's past ordered/liked/disliked items
    # user_seen_items = get_user_seen_items(user_id) # Placeholder function
    user_seen_items = set() # For demo, assume no items seen yet

    for i in sorted_indices:
        current_item_id = item_ids_list[i]
        if current_item_id not in user_seen_items:
            recommended_items.append({
                "item_id": current_item_id,
                "score": float(similarities[0][i]) # Convert numpy.float32 to float for JSON
            })
        if len(recommended_items) >= limit:
            break
            
    return {
        "user_id": user_id,
        "recommendations": recommended_items
    }

@router.post("/swipe")
async def record_swipe_and_update_profile(
    user_id: str | int, # Or a Pydantic model for the request body
    item_id: str | int,
    action: str # "like" or "dislike"
):
    """
    Records a user's swipe action and updates their profile vector in memory.
    NOTE: For a production system, user profile updates should be persistent
    and handled more robustly (e.g., updating in a DB or a dedicated profile store).
    This in-memory update is for demo purposes and immediate feedback.
    """
    item_vectors_dict = ML_DATA_CACHE.get("item_vectors")
    user_profiles_dict = ML_DATA_CACHE.get("user_profile_vectors")
    
    if not item_vectors_dict:
        raise HTTPException(status_code=503, detail="Item vectors not loaded.")
    if user_profiles_dict is None: # Allow it to be an empty dict
        ML_DATA_CACHE["user_profile_vectors"] = {}
        user_profiles_dict = ML_DATA_CACHE["user_profile_vectors"]

    # Convert item_id to int if it's a string (for compatibility with mock data)
    try:
        item_id_key = int(item_id) if isinstance(item_id, str) else item_id
    except ValueError:
        item_id_key = item_id

    item_vector = item_vectors_dict.get(item_id_key)
    if item_vector is None:
        raise HTTPException(status_code=404, detail=f"Item {item_id} not found or has no vector.")

    # Convert user_id for consistency
    try:
        user_id_key = str(user_id)  # Keep user_id as string for simplicity
    except ValueError:
        user_id_key = str(user_id)
        
    current_profile = user_profiles_dict.get(user_id_key)

    # Simplified profile update - just record the action for now
    if action not in ["like", "dislike"]:
        raise HTTPException(status_code=400, detail="Invalid action. Must be 'like' or 'dislike'.")
    
    # For now, just create a simple profile based on the item vector
    if current_profile is None:
        # Initialize with the item vector for simplicity
        user_profiles_dict[user_id_key] = item_vector.copy()
    else:
        # Simple averaging for demo purposes
        try:
            if action == "like":
                # Move profile towards the liked item
                user_profiles_dict[user_id_key] = (current_profile + item_vector) / 2
            else:  # dislike
                # Keep current profile unchanged for dislikes (simplified)
                pass
        except Exception as e:
            # If there's any error with numpy operations, just use the item vector
            user_profiles_dict[user_id_key] = item_vector.copy()
    
    return {
        "status": "success", 
        "user_id": user_id, 
        "action": action,
        "item_id": item_id,
        "message": f"Recorded {action} for item {item_id}"
    }

@router.get("/{user_id}/clouds")
async def list_user_clouds(user_id: str | int):
    """Return all taste-clouds for a given user."""
    clouds = await vector_db.list_taste_clouds(str(user_id))
    return {"user_id": user_id, "clouds": clouds}

@router.get("/cloud/{cloud_id}")
async def recommendations_for_cloud(cloud_id: int, limit: int = 10):
    """Get recommendations relative to a specific taste-cloud."""
    recs = await vector_db.get_cloud_recommendations(cloud_id, limit)
    if not recs:
        raise HTTPException(status_code=404, detail="Cloud not found or has no recommendations")
    return {"cloud_id": cloud_id, "recommendations": recs}

