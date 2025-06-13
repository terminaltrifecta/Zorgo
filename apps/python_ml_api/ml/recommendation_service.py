"""
ML Recommendation Service for Zorgo
Now using REAL ingredient-based embeddings and meaningful recommendations
ENHANCED: Now includes order history for even better personalization!
"""

import numpy as np
from typing import Dict, List, Tuple, Optional
from sklearn.metrics.pairwise import cosine_similarity
from .real_ingredient_processor import RealIngredientProcessor, SAMPLE_MENU_ITEMS, generate_real_item_vectors
import json
import os
from supabase import create_client, Client

class RecommendationService:
    def __init__(self):
        self.processor = RealIngredientProcessor()
        self.processor.build_vocabulary(SAMPLE_MENU_ITEMS)
        
        # Generate real item vectors based on ingredients
        print("🍽️  Generating real ingredient-based item vectors...")
        self.item_vectors = generate_real_item_vectors()
        
        # Customer preference vectors (learned from swipes AND order history)
        self.customer_preferences = {}
        
        # Initialize Supabase client for order history
        self.supabase = None
        try:
            supabase_url = os.getenv("SUPABASE_URL")
            supabase_key = os.getenv("SUPABASE_SECRET_KEY")  # Using service key for full access
            if supabase_url and supabase_key:
                self.supabase = create_client(supabase_url, supabase_key)
                print("✅ Connected to Supabase for order history analysis")
            else:
                print("⚠️  Supabase credentials not found - order history disabled")
        except Exception as e:
            print(f"⚠️  Could not connect to Supabase: {e}")
        
        print(f"✅ Recommendation service initialized with {len(self.item_vectors)} real menu items")
    
    def get_customer_order_history(self, customer_id: str) -> List[Dict]:
        """Get customer's order history from database"""
        if not self.supabase:
            return []
        
        try:
            # Get orders and ordered items for this customer
            response = self.supabase.table("orders").select(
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
            
            print(f"📊 Found {len(order_history)} ordered items for customer {customer_id}")
            return order_history
            
        except Exception as e:
            print(f"❌ Error fetching order history: {e}")
            return []
    
    def calculate_order_preference_boost(self, order_history: List[Dict]) -> Dict[int, float]:
        """Calculate preference boost based on order history"""
        item_scores = {}
        
        for order_item in order_history:
            item_id = order_item["item_id"]
            quantity = order_item["quantity"]
            
            # Base score from ordering the item
            base_score = 1.0
            
            # Boost for quantity (ordering multiple of same item shows strong preference)
            quantity_boost = min(quantity * 0.2, 1.0)  # Cap at 1.0
            
            # TODO: Add recency boost based on time_placed
            # More recent orders should have higher weight
            
            total_score = base_score + quantity_boost
            
            if item_id in item_scores:
                item_scores[item_id] += total_score
            else:
                item_scores[item_id] = total_score
        
        return item_scores
    
    def get_customer_preference_vector(self, customer_id: str) -> np.ndarray:
        """Get or initialize customer preference vector (now includes order history!)"""
        if customer_id not in self.customer_preferences:
            # Initialize with neutral preferences
            base_vector = np.random.normal(0, 0.1, 50).astype(np.float32)
            
            # 🆕 ENHANCE WITH ORDER HISTORY
            order_history = self.get_customer_order_history(customer_id)
            if order_history:
                print(f"🎯 Enhancing preferences with order history for customer {customer_id}")
                
                # Calculate order-based preferences
                order_scores = self.calculate_order_preference_boost(order_history)
                
                # Apply order history to preference vector
                for item_id, score in order_scores.items():
                    if item_id in self.item_vectors:
                        item_vector = self.item_vectors[item_id]
                        # Add order preference (weighted less than explicit swipes)
                        base_vector += 0.3 * score * item_vector  # 30% weight for order history
                        print(f"  📈 Boosted preference for item {item_id} (ordered {score:.1f}x)")
                
                # Normalize after applying order history
                norm = np.linalg.norm(base_vector)
                if norm > 0:
                    base_vector = base_vector / norm
            
            self.customer_preferences[customer_id] = base_vector
        
        return self.customer_preferences[customer_id]
    
    def update_customer_preferences(self, customer_id: str, item_id: int, liked: bool, learning_rate: float = 0.1):
        """Update customer preferences based on swipe feedback (swipes have higher weight than orders)"""
        if item_id not in self.item_vectors:
            print(f"⚠️  Item {item_id} not found in vectors")
            return
        
        customer_vector = self.get_customer_preference_vector(customer_id)
        item_vector = self.item_vectors[item_id]
        
        if liked:
            # Move customer preferences toward liked item (higher weight than order history)
            customer_vector += learning_rate * item_vector
            print(f"👍 Customer {customer_id} liked item {item_id} - preferences updated (swipe > order history)")
        else:
            # Move customer preferences away from disliked item
            customer_vector -= learning_rate * 0.5 * item_vector  # Smaller penalty for dislikes
            print(f"👎 Customer {customer_id} disliked item {item_id} - preferences updated")
        
        # Normalize to prevent vector from growing too large
        norm = np.linalg.norm(customer_vector)
        if norm > 0:
            customer_vector = customer_vector / norm
        
        self.customer_preferences[customer_id] = customer_vector
    
    def get_recommendations(self, customer_id: str, exclude_items: List[int] = None, top_k: int = 10) -> List[Dict]:
        """Get personalized recommendations for customer (now enhanced with order history!)"""
        if exclude_items is None:
            exclude_items = []
        
        # This will automatically include order history when getting customer vector
        customer_vector = self.get_customer_preference_vector(customer_id)
        
        # Calculate similarities with all items
        similarities = []
        for item_id, item_vector in self.item_vectors.items():
            if item_id in exclude_items:
                continue
                
            # Calculate cosine similarity
            similarity = cosine_similarity(
                customer_vector.reshape(1, -1), 
                item_vector.reshape(1, -1)
            )[0][0]
            
            similarities.append((item_id, similarity))
        
        # Sort by similarity (highest first)
        similarities.sort(key=lambda x: x[1], reverse=True)
        
        # Get top recommendations with item details
        recommendations = []
        for item_id, similarity in similarities[:top_k]:
            # Find item details from sample data
            item_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == item_id), None)
            if item_details:
                # Parse ingredients for display
                ingredients = self.processor.parse_ingredients_from_json(item_details['ingredients'])
                
                recommendations.append({
                    'item_id': item_id,
                    'name': item_details['name'],
                    'ingredients': ingredients,
                    'similarity_score': float(similarity),
                    'confidence': float(min(abs(similarity) * 100, 100))  # Convert to percentage and ensure it's a float
                })
        
        print(f"🎯 Generated {len(recommendations)} recommendations for customer {customer_id} (including order history)")
        return recommendations
    
    def get_customer_insights(self, customer_id: str) -> Dict:
        """Get insights about customer's preferences from both swipes and orders"""
        insights = {
            "customer_id": customer_id,
            "has_swipe_data": customer_id in self.customer_preferences,
            "order_history": [],
            "top_ordered_items": [],
            "preference_sources": []
        }
        
        # Get order history insights
        order_history = self.get_customer_order_history(customer_id)
        if order_history:
            insights["order_history"] = order_history
            
            # Calculate most ordered items
            item_counts = {}
            for order_item in order_history:
                item_id = order_item["item_id"]
                quantity = order_item["quantity"]
                item_counts[item_id] = item_counts.get(item_id, 0) + quantity
            
            # Get top ordered items with names
            top_items = sorted(item_counts.items(), key=lambda x: x[1], reverse=True)[:5]
            for item_id, count in top_items:
                item_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == item_id), None)
                if item_details:
                    insights["top_ordered_items"].append({
                        "item_id": item_id,
                        "name": item_details["name"],
                        "total_quantity": count
                    })
            
            insights["preference_sources"].append("order_history")
        
        if customer_id in self.customer_preferences:
            insights["preference_sources"].append("swipe_data")
        
        return insights

    def get_similar_items(self, item_id: int, top_k: int = 5) -> List[Dict]:
        """Find items similar to a given item (for 'customers who liked this also liked')"""
        if item_id not in self.item_vectors:
            return []
        
        target_vector = self.item_vectors[item_id]
        similarities = []
        
        for other_item_id, other_vector in self.item_vectors.items():
            if other_item_id == item_id:
                continue
                
            similarity = cosine_similarity(
                target_vector.reshape(1, -1),
                other_vector.reshape(1, -1)
            )[0][0]
            
            similarities.append((other_item_id, similarity))
        
        similarities.sort(key=lambda x: x[1], reverse=True)
        
        similar_items = []
        for other_item_id, similarity in similarities[:top_k]:
            item_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == other_item_id), None)
            if item_details:
                ingredients = self.processor.parse_ingredients_from_json(item_details['ingredients'])
                similar_items.append({
                    'item_id': other_item_id,
                    'name': item_details['name'],
                    'ingredients': ingredients,
                    'similarity_score': float(similarity)
                })
        
        return similar_items
    
    def explain_recommendation(self, customer_id: str, item_id: int) -> str:
        """Explain why an item was recommended (now includes order history context!)"""
        if item_id not in self.item_vectors:
            return "Item not found"
        
        customer_vector = self.get_customer_preference_vector(customer_id)
        item_vector = self.item_vectors[item_id]
        
        # Find item details
        item_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == item_id), None)
        if not item_details:
            return "Item details not found"
        
        ingredients = self.processor.parse_ingredients_from_json(item_details['ingredients'])
        
        # Calculate similarity
        similarity = cosine_similarity(
            customer_vector.reshape(1, -1),
            item_vector.reshape(1, -1)
        )[0][0]
        
        # Get order history context
        order_history = self.get_customer_order_history(customer_id)
        order_context = ""
        if order_history:
            # Check if they've ordered similar ingredients before
            ordered_items = set(item["item_id"] for item in order_history)
            similar_ordered = []
            for ordered_id in ordered_items:
                if ordered_id in self.item_vectors:
                    ordered_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == ordered_id), None)
                    if ordered_details:
                        similar_ordered.append(ordered_details["name"])
            
            if similar_ordered:
                order_context = f" Since you've enjoyed {', '.join(similar_ordered[:2])}, "
        
        # Generate explanation based on ingredients and similarity
        if similarity > 0.7:
            explanation = f"Highly recommended!{order_context}Based on your preferences, you'll love the {', '.join(ingredients[:3])} in this {item_details['name']}."
        elif similarity > 0.4:
            explanation = f"Good match!{order_context}This {item_details['name']} with {', '.join(ingredients[:2])} aligns with your taste profile."
        elif similarity > 0.1:
            explanation = f"Worth trying!{order_context}The {ingredients[0] if ingredients else 'flavors'} in this {item_details['name']} might surprise you."
        else:
            explanation = f"Something different!{order_context}This {item_details['name']} offers a new flavor experience."
        
        return explanation

    def get_smart_swipe_recommendations(self, customer_id: str, swiped_items: List[int] = None, 
                                       liked_items: List[int] = None, disliked_items: List[int] = None, 
                                       top_k: int = 5) -> List[Dict]:
        """Get intelligent recommendations for Tinder swipe that adapt based on session behavior"""
        if swiped_items is None:
            swiped_items = []
        if liked_items is None:
            liked_items = []
        if disliked_items is None:
            disliked_items = []
        
        print(f"🎯 Getting smart swipe recommendations for {customer_id}")
        print(f"   📊 Session stats: {len(swiped_items)} swiped, {len(liked_items)} liked, {len(disliked_items)} disliked")
        
        # Strategy 1: If they haven't liked anything yet, show diverse options
        if not liked_items:
            print("   🌟 Strategy: Diverse exploration (no likes yet)")
            return self.get_diverse_recommendations(customer_id, swiped_items, top_k)
        
        # Strategy 2: If they've liked items, show similar items
        if len(liked_items) >= 2:
            print("   🎯 Strategy: Similarity-based (multiple likes detected)")
            return self.get_similarity_based_recommendations(customer_id, liked_items, swiped_items, top_k)
        
        # Strategy 3: Mixed approach for early learning
        print("   🔄 Strategy: Mixed exploration + similarity")
        return self.get_mixed_recommendations(customer_id, liked_items, swiped_items, top_k)
    
    def get_diverse_recommendations(self, customer_id: str, exclude_items: List[int], top_k: int) -> List[Dict]:
        """Get diverse recommendations across different food categories"""
        recommendations = []
        
        # Get items from different categories
        category_items = {
            'tacos': [1, 2, 310, 311, 313],  # Simple tacos
            'burritos': [285, 281, 284],     # Burritos
            'quesadillas': [290, 291, 292, 294],  # Quesadillas  
            'bowls': [295, 296, 300],        # Bowls
            'other': [324]                   # Other items
        }
        
        # Try to get at least one item from each category
        for category, item_ids in category_items.items():
            available_items = [id for id in item_ids if id not in exclude_items and id in self.item_vectors]
            if available_items and len(recommendations) < top_k:
                # Get the best item from this category for this customer
                customer_vector = self.get_customer_preference_vector(customer_id)
                
                best_item_id = None
                best_similarity = -1
                
                for item_id in available_items:
                    item_vector = self.item_vectors[item_id]
                    similarity = cosine_similarity(
                        customer_vector.reshape(1, -1),
                        item_vector.reshape(1, -1)
                    )[0][0]
                    
                    if similarity > best_similarity:
                        best_similarity = similarity
                        best_item_id = item_id
                
                if best_item_id:
                    item_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == best_item_id), None)
                    if item_details:
                        ingredients = self.processor.parse_ingredients_from_json(item_details['ingredients'])
                        recommendations.append({
                            'item_id': best_item_id,
                            'name': item_details['name'],
                            'ingredients': ingredients,
                            'similarity_score': float(best_similarity),
                            'confidence': float(min(abs(best_similarity) * 100, 100)),
                            'recommendation_reason': f'diverse_{category}'
                        })
        
        # Fill remaining slots with top recommendations
        if len(recommendations) < top_k:
            remaining = self.get_recommendations(customer_id, exclude_items + [r['item_id'] for r in recommendations], top_k - len(recommendations))
            for rec in remaining:
                rec['recommendation_reason'] = 'general_preference'
            recommendations.extend(remaining)
        
        print(f"   ✅ Generated {len(recommendations)} diverse recommendations")
        return recommendations[:top_k]
    
    def get_similarity_based_recommendations(self, customer_id: str, liked_items: List[int], 
                                           exclude_items: List[int], top_k: int) -> List[Dict]:
        """Get recommendations similar to items the user has liked"""
        recommendations = []
        similarity_scores = {}
        
        # For each liked item, find similar items
        for liked_id in liked_items:
            if liked_id in self.item_vectors:
                similar_items = self.get_similar_items(liked_id, top_k=10)
                
                for similar_item in similar_items:
                    item_id = similar_item['item_id']
                    if item_id not in exclude_items and item_id not in [r['item_id'] for r in recommendations]:
                        # Boost score based on similarity to liked items
                        if item_id in similarity_scores:
                            similarity_scores[item_id] += similar_item['similarity_score']
                        else:
                            similarity_scores[item_id] = similar_item['similarity_score']
        
        # Sort by similarity score and get top items
        sorted_items = sorted(similarity_scores.items(), key=lambda x: x[1], reverse=True)
        
        for item_id, score in sorted_items[:top_k]:
            item_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == item_id), None)
            if item_details:
                ingredients = self.processor.parse_ingredients_from_json(item_details['ingredients'])
                
                # Find which liked items this is similar to
                similar_to = []
                for liked_id in liked_items:
                    if liked_id in self.item_vectors:
                        similar_items = self.get_similar_items(liked_id, top_k=5)
                        if any(item['item_id'] == item_id for item in similar_items):
                            liked_details = next((item for item in SAMPLE_MENU_ITEMS if item['item_id'] == liked_id), None)
                            if liked_details:
                                similar_to.append(liked_details['name'])
                
                recommendations.append({
                    'item_id': item_id,
                    'name': item_details['name'],
                    'ingredients': ingredients,
                    'similarity_score': float(score),
                    'confidence': float(min(abs(score) * 100, 100)),
                    'recommendation_reason': f'similar_to_liked',
                    'similar_to_items': similar_to[:2]  # Show up to 2 similar items
                })
        
        print(f"   ✅ Generated {len(recommendations)} similarity-based recommendations")
        return recommendations
    
    def get_mixed_recommendations(self, customer_id: str, liked_items: List[int], 
                                exclude_items: List[int], top_k: int) -> List[Dict]:
        """Get a mix of similar items and diverse options"""
        recommendations = []
        
        # Get some similar items (60% of recommendations)
        similar_count = max(1, int(top_k * 0.6))
        if liked_items:
            similar_recs = self.get_similarity_based_recommendations(customer_id, liked_items, exclude_items, similar_count)
            recommendations.extend(similar_recs)
        
        # Get some diverse items (40% of recommendations)
        diverse_count = top_k - len(recommendations)
        if diverse_count > 0:
            used_items = exclude_items + [r['item_id'] for r in recommendations]
            diverse_recs = self.get_diverse_recommendations(customer_id, used_items, diverse_count)
            for rec in diverse_recs:
                rec['recommendation_reason'] = 'diverse_exploration'
            recommendations.extend(diverse_recs)
        
        print(f"   ✅ Generated {len(recommendations)} mixed recommendations")
        return recommendations[:top_k]

# Global instance
recommendation_service = RecommendationService() 