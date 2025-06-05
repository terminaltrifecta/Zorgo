# apps/python_ml_api/app/routers/recommendations_router.py
from fastapi import APIRouter, HTTPException, Depends
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity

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


    item_vector = item_vectors_dict.get(item_id)
    if item_vector is None:
        raise HTTPException(status_code=404, detail=f"Item {item_id} not found or has no vector.")

    user_id_key = user_id # Assume type matches
    current_profile = user_profiles_dict.get(user_id_key)

    # Learning rate / update factor
    alpha = 0.1 

    if current_profile is None:
        # Initialize profile if it's a new user swipe (after cold start phase)
        current_profile = np.zeros_like(item_vector) 
    
    if action == "like":
        updated_profile = current_profile + alpha * (item_vector - current_profile)
    elif action == "dislike":
        updated_profile = current_profile - alpha * (item_vector - current_profile) # Move away from disliked
    else:
        raise HTTPException(status_code=400, detail="Invalid action. Must be 'like' or 'dislike'.")
    
    # Normalize the profile (optional but good practice)
    norm = np.linalg.norm(updated_profile)
    if norm > 0:
        updated_profile = updated_profile / norm
        
    user_profiles_dict[user_id_key] = updated_profile
    # print(f"Updated profile for user {user_id_key} after '{action}' on item {item_id}")
    
    return {"status": "success", "user_id": user_id, "updated_profile_snippet": list(updated_profile[:5])}

