# apps/python_ml_api/app/services/recommendation_service.py
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
# from ml.embedding_generator import ML_DATA_CACHE # Or pass cache during instantiation

class RecommendationService:
    def __init__(self, ml_data_cache: dict):
        self.item_vectors = ml_data_cache.get("item_vectors", {})
        self.user_profiles = ml_data_cache.get("user_profile_vectors", {})
        # self.user_interaction_history = ... # Load or get access to user history service

    def _get_user_profile_vector(self, user_id: str | int) -> np.ndarray | None:
        profile_vec = self.user_profiles.get(user_id)
        if profile_vec is None:
            # Implement cold start strategy: e.g., average of popular items or global average
            if self.item_vectors:
                all_item_vecs_list = list(self.item_vectors.values())
                if all_item_vecs_list:
                    print(f"Profile for user {user_id} not found. Using average item vector for cold start.")
                    return np.mean(all_item_vecs_list, axis=0)
            print(f"Profile for user {user_id} not found, and no fallback available.")
            return None
        return profile_vec

    def get_recommendations(self, user_id: str | int, limit: int = 10) -> list[dict]:
        if not self.item_vectors:
            return []

        user_profile_vector = self._get_user_profile_vector(user_id)
        if user_profile_vector is None:
            return [] # Or raise error / return default popular items

        item_ids_list = list(self.item_vectors.keys())
        all_items_matrix = np.array(list(self.item_vectors.values()))

        if user_profile_vector.ndim == 1:
            user_profile_vector_reshaped = user_profile_vector.reshape(1, -1)
        else:
            user_profile_vector_reshaped = user_profile_vector
        
        if all_items_matrix.shape[0] == 0:
            return []

        similarities = cosine_similarity(user_profile_vector_reshaped, all_items_matrix)
        sorted_indices = np.argsort(similarities[0])[::-1]

        recommendations = []
        # user_seen_items = self.get_user_seen_items(user_id) # Placeholder
        user_seen_items = set() 

        for i in sorted_indices:
            current_item_id = item_ids_list[i]
            if current_item_id not in user_seen_items:
                recommendations.append({
                    "item_id": current_item_id,
                    "score": float(similarities[0][i])
                })
            if len(recommendations) >= limit:
                break
        return recommendations

    def update_user_profile_on_swipe(self, user_id: str | int, item_id: str | int, action: str):
        item_vector = self.item_vectors.get(item_id)
        if item_vector is None:
            print(f"Item {item_id} not found for swipe update.")
            return False # Or raise error

        current_profile = self.user_profiles.get(user_id)
        alpha = 0.1 # Learning rate for profile update

        if current_profile is None: # First interaction for this user in this session
            current_profile = np.zeros_like(item_vector)
        
        if action == "like":
            updated_profile = current_profile + alpha * (item_vector - current_profile)
        elif action == "dislike":
            updated_profile = current_profile - alpha * (item_vector - current_profile)
        else:
            print(f"Invalid swipe action: {action}")
            return False
        
        norm = np.linalg.norm(updated_profile)
        if norm > 0:
            self.user_profiles[user_id] = updated_profile / norm
        else:
             self.user_profiles[user_id] = updated_profile # Avoid division by zero if vector becomes zero
        
        # print(f"Service: Updated profile for user {user_id} after '{action}' on item {item_id}")
        return True
