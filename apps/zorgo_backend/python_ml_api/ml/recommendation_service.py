"""
ML Recommendation Service for Zorgo
Now using REAL ingredient-based embeddings and meaningful recommendations
ENHANCED: Now includes order history for even better personalization!
UPDATED: Now uses live Supabase menu data instead of hardcoded samples!
FIXED: Now properly handles phone number to customer_id lookups!
"""

import numpy as np
from typing import Dict, List, Tuple, Optional
from sklearn.metrics.pairwise import cosine_similarity
from .real_ingredient_processor import RealIngredientProcessor
from .supabase_menu_loader import supabase_menu_loader
from .supabase_customer_service import supabase_customer_service
import json
import os
from supabase import create_client, Client

class RecommendationService:
    def __init__(self):
        self.processor = RealIngredientProcessor()
        
        # Load LIVE menu items from Supabase
        print("🔄 Loading live menu items from Supabase...")
        self.menu_items = supabase_menu_loader.get_menu_items()
        print(f"✅ Loaded {len(self.menu_items)} live menu items from Supabase!")
        
        # Create embeddings for all menu items
        print("🧠 Creating ingredient embeddings for live menu items...")
        self.item_embeddings = {}
        for item in self.menu_items:
            ingredients = item.get('ingredients', [])
            if ingredients:
                embedding = self.processor.get_item_embedding(ingredients)
                self.item_embeddings[item['item_id']] = embedding
                
        print(f"🎯 Created embeddings for {len(self.item_embeddings)} menu items")
        
        # User preference storage (in production, this would be in database)
        self.user_preferences = {}  # user_id -> preference_vector
        self.user_swipe_history = {}  # user_id -> [(item_id, liked, timestamp)]
        
        # Supabase client for order history (using new customer service)
        self.customer_service = supabase_customer_service
        
    def record_swipe(self, user_identifier: str, item_id: int, liked: bool):
        """Record a user's swipe/rating for an item and save to database"""
        if user_identifier not in self.user_swipe_history:
            self.user_swipe_history[user_identifier] = []
        
        import time
        timestamp = time.time()
        self.user_swipe_history[user_identifier].append((item_id, liked, timestamp))
        
        # Update user preferences based on this swipe
        self._update_user_preferences(user_identifier)
        
        # Save to database (staging schema)
        try:
            import asyncio
            asyncio.create_task(self._save_swipe_to_database(user_identifier, item_id, liked, timestamp))
        except Exception as e:
            print(f"⚠️ Failed to save swipe to database: {e}")
        
        action = "liked" if liked else "disliked"
        print(f"👍👎 Customer {user_identifier} {action} item {item_id} - preferences updated")
        
    def get_customer_order_history(self, user_identifier: str) -> List[Dict]:
        """
        Get customer's order history using phone number lookup
        
        Args:
            user_identifier: Could be phone number or customer_id string
        """
        # If user_identifier looks like a phone number, use customer service
        if user_identifier.isdigit() and len(user_identifier) == 10:
            # It's a phone number
            return self.customer_service.get_order_history_by_phone(user_identifier)
        else:
            # Try to parse as customer_id or assume it's a test user
            try:
                customer_id = int(user_identifier)
                # Direct customer_id lookup (legacy support)
                return self._get_order_history_by_customer_id(customer_id)
            except ValueError:
                # It's a test user identifier, no order history
                print(f"👤 Test user {user_identifier} - no order history available")
                return []
    
    def _get_order_history_by_customer_id(self, customer_id: int) -> List[Dict]:
        """Legacy method for direct customer_id lookup"""
        if not self.customer_service.supabase:
            return []
        
        try:
            response = self.customer_service.supabase.table("orders").select(
                "order_id, time_placed, ordered_items(item_id, quantity)"
            ).eq("customer_id", customer_id).execute()
            
            order_history = []
            for order in response.data:
                for item in order.get("ordered_items", []):
                    order_history.append({
                        "item_id": item["item_id"],
                        "quantity": item["quantity"],
                        "time_placed": order["time_placed"]
                    })
            
            print(f"📊 Found {len(order_history)} ordered items for customer ID {customer_id}")
            return order_history
            
        except Exception as e:
            print(f"❌ Error fetching order history for customer ID {customer_id}: {e}")
            return []
    
    def _update_user_preferences(self, user_identifier: str):
        """Update user preference vector based on their swipe history and order history"""
        
        # Combine swipe data with order history
        swipe_data = self.user_swipe_history.get(user_identifier, [])
        order_history = self.get_customer_order_history(user_identifier)
        
        all_interactions = []
        
        # Add swipe data (higher weight since it's explicit preference)
        for item_id, liked, timestamp in swipe_data:
            if item_id in self.item_embeddings:
                weight = 1.0 if liked else -0.5  # Negative weight for dislikes
                all_interactions.append((self.item_embeddings[item_id], weight))
                
        # Add order history (lower weight, but positive signal)
        for order_item in order_history:
            item_id = order_item['item_id']
            quantity = order_item.get('quantity', 1)
            if item_id in self.item_embeddings:
                # Order history gets 30% weight compared to swipe data
                weight = 0.3 * quantity
                all_interactions.append((self.item_embeddings[item_id], weight))
        
        if not all_interactions:
            return
        
        # Calculate weighted average preference vector
        total_weight = sum(weight for _, weight in all_interactions)
        if total_weight <= 0:
            # If mostly negative interactions, create a weak preference
            total_weight = 0.1
        
        preference_vector = np.zeros(50)  # 50D ingredient embedding
        for embedding, weight in all_interactions:
            preference_vector += embedding * weight
        
        preference_vector /= total_weight
        self.user_preferences[user_identifier] = preference_vector
        
        # Debug info
        swipe_likes = sum(1 for _, liked, _ in swipe_data if liked)
        swipe_dislikes = sum(1 for _, liked, _ in swipe_data if not liked)
        order_items = len(order_history)
        
        print(f"🧠 Updated preferences for {user_identifier}: {swipe_likes} likes, {swipe_dislikes} dislikes, {order_items} order items")
    
    def get_recommendations(self, user_identifier: str, top_k: int = 10, exclude_items: List[int] = None) -> List[Dict]:
        """Get personalized recommendations for a user"""
        
        if exclude_items is None:
            exclude_items = []
        
        # Update preferences first (includes order history)
        self._update_user_preferences(user_identifier)
        
        # Get user preference vector
        user_pref = self.user_preferences.get(user_identifier)
        
        if user_pref is None:
            # No preferences yet, return popular/random items
            print(f"🆕 New user {user_identifier} - returning popular items")
            return self._get_popular_items(top_k, exclude_items)
        
        # Calculate similarity scores
        recommendations = []
        for item in self.menu_items:
            item_id = item['item_id']
            
            if item_id in exclude_items or item_id not in self.item_embeddings:
                continue
                
            item_embedding = self.item_embeddings[item_id]
            similarity = cosine_similarity([user_pref], [item_embedding])[0][0]
            
            recommendations.append({
                'item_id': item_id,
                'name': item['name'],
                'price': item['price'],
                'similarity_score': float(similarity),
                'confidence': float(similarity * 100),  # Add confidence as percentage for frontend
                'ingredients': item.get('ingredients', [])
            })
        
        # Sort by similarity and return top_k
        recommendations.sort(key=lambda x: x['similarity_score'], reverse=True)
        top_recommendations = recommendations[:top_k]
        
        print(f"🎯 Generated {len(top_recommendations)} recommendations for customer {user_identifier} (live Supabase data + order history)")
        
        return top_recommendations
    
    def _get_popular_items(self, top_k: int, exclude_items: List[int]) -> List[Dict]:
        """Get popular items for new users"""
        popular_items = []
        for item in self.menu_items[:top_k * 2]:  # Get more than needed in case of exclusions
            if item['item_id'] not in exclude_items:
                popular_items.append({
                    'item_id': item['item_id'],
                    'name': item['name'],
                    'price': item['price'],
                    'similarity_score': 0.5,  # Neutral score
                    'confidence': 50.0,  # Neutral confidence as percentage
                    'ingredients': item.get('ingredients', [])
                })
                
        return popular_items[:top_k]

    def get_diverse_recommendations(self, user_identifier: str, top_k: int = 10, exclude_items: List[int] = None) -> List[Dict]:
        """Get diverse recommendations that cover different cuisine types"""
        base_recs = self.get_recommendations(user_identifier, top_k * 2, exclude_items)
        
        # Simple diversity: pick every other recommendation
        diverse_recs = []
        for i, rec in enumerate(base_recs):
            if i % 2 == 0:  # Pick every other item for diversity
                diverse_recs.append(rec)
            if len(diverse_recs) >= top_k:
                break
        
        return diverse_recs

    # Legacy methods for V1 API compatibility
    def update_customer_preferences(self, customer_id: str, item_id: int, liked: bool):
        """Legacy method - calls record_swipe"""
        return self.record_swipe(customer_id, item_id, liked)
    
    def update_preferences(self, user_identifier: str, item_id: int, liked: bool):
        """Method expected by unified ML system - calls record_swipe"""
        return self.record_swipe(user_identifier, item_id, liked)

    def get_similar_items(self, item_id: int, top_k: int = 5) -> List[Dict]:
        """Get items similar to a given item based on ingredients"""
        if item_id not in self.item_embeddings:
            return []
        
        target_embedding = self.item_embeddings[item_id]
        similarities = []
        
        for other_item in self.menu_items:
            other_id = other_item['item_id']
            if other_id == item_id or other_id not in self.item_embeddings:
                continue
                
            other_embedding = self.item_embeddings[other_id]
            similarity = cosine_similarity([target_embedding], [other_embedding])[0][0]
            
            similarities.append({
                'item_id': other_id,
                'name': other_item['name'],
                'price': other_item['price'],
                'similarity_score': float(similarity),
                'confidence': float(similarity * 100),  # Add confidence as percentage for frontend
                'ingredients': other_item.get('ingredients', [])
            })
        
        # Sort by similarity and return top_k
        similarities.sort(key=lambda x: x['similarity_score'], reverse=True)
        return similarities[:top_k]
    
    def explain_recommendation(self, customer_id: str, item_id: int) -> Dict:
        """Explain why an item was recommended"""
        
        # Get customer preference info
        has_swipe_data = len(self.user_swipe_history.get(customer_id, [])) > 0
        order_history = self.get_customer_order_history(customer_id)
        
        explanation = {
            "item_id": item_id,
            "customer_id": customer_id,
            "reasons": [],
            "confidence": 0.5
        }
        
        # Find the item in menu
        item_info = None
        for item in self.menu_items:
            if item['item_id'] == item_id:
                item_info = item
                break
        
        if not item_info:
            explanation["reasons"].append("Item not found in menu")
            return explanation
        
        if has_swipe_data:
            explanation["reasons"].append("Based on your previous likes and dislikes")
            explanation["confidence"] = 0.7
        
        if order_history:
            explanation["reasons"].append(f"Based on your order history ({len(order_history)} previous orders)")
            explanation["confidence"] = 0.6
        
        if not has_swipe_data and not order_history:
            explanation["reasons"].append("Popular item recommended for new customers")
            explanation["confidence"] = 0.3
        
        # Add ingredient-based reasoning
        ingredients = item_info.get('ingredients', [])
        if ingredients:
            explanation["reasons"].append(f"Contains ingredients: {', '.join(ingredients[:3])}")
        
        # Add a ready-to-render text version for frontend
        explanation["explanation_text"] = " • ".join(explanation["reasons"]) if explanation["reasons"] else "No specific explanation available"
        
        return explanation

    def get_customer_insights(self, customer_id: str) -> Dict:
        """Get insights about customer preferences"""
        
        swipe_data = self.user_swipe_history.get(customer_id, [])
        order_history = self.get_customer_order_history(customer_id)
        
        insights = {
            "customer_id": customer_id,
            "total_swipes": len(swipe_data),
            "total_orders": len(order_history),
            "preference_strength": "unknown"
        }
        
        if swipe_data:
            likes = sum(1 for _, liked, _ in swipe_data if liked)
            dislikes = len(swipe_data) - likes
            insights["likes"] = likes
            insights["dislikes"] = dislikes
            insights["like_ratio"] = likes / len(swipe_data) if swipe_data else 0
            
            if likes > dislikes * 2:
                insights["preference_strength"] = "easy to please"
            elif dislikes > likes:
                insights["preference_strength"] = "selective"
            else:
                insights["preference_strength"] = "balanced"
        
        if order_history:
            # Analyze order patterns
            ordered_items = set(item['item_id'] for item in order_history)
            insights["unique_items_ordered"] = len(ordered_items)
            insights["repeat_order_rate"] = (len(order_history) - len(ordered_items)) / len(order_history) if order_history else 0
        
        return insights
    
    def get_customer_preference_vector(self, customer_id: str):
        """Get customer's preference vector"""
        return self.user_preferences.get(customer_id, np.zeros(50))
    
    async def _save_swipe_to_database(self, user_identifier: str, item_id: int, liked: bool, timestamp: float):
        """Save swipe interaction to staging database"""
        try:
            # Convert user_identifier to customer_id
            customer_id = None
            if user_identifier.isdigit():
                customer_id = int(user_identifier)
            else:
                # For now, just use user_identifier as string ID
                customer_id = user_identifier
            
            # Use vector database adapter to save interaction
            from .vector_database_adapter import vector_db
            if not vector_db.pg_connection:
                await vector_db.connect()
            
            if vector_db.pg_connection:
                # Save to staging.user_ml_interactions
                interaction_query = """
                    INSERT INTO staging.user_ml_interactions (
                        customer_id, item_id, interaction_type, liked, 
                        interaction_context, interaction_timestamp
                    ) VALUES ($1, $2, $3, $4, $5, to_timestamp($6))
                    ON CONFLICT DO NOTHING
                """
                
                await vector_db.pg_connection.execute(
                    interaction_query,
                    customer_id,
                    item_id,
                    'swipe',
                    liked,
                    '{}',  # empty context for now
                    timestamp
                )
                print(f"💾 Saved swipe to database: customer {customer_id}, item {item_id}, liked {liked}")
            
        except Exception as e:
            print(f"❌ Error saving swipe to database: {e}")

# Global instance
recommendation_service = RecommendationService() 