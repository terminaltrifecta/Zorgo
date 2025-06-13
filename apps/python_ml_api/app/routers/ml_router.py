"""
ML API Router - Now with REAL ingredient-based recommendations!
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from ml.recommendation_service import recommendation_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/ml", tags=["ml"])

class SwipeRequest(BaseModel):
    customer_id: str
    item_id: int
    liked: bool

class RecommendationRequest(BaseModel):
    customer_id: str
    exclude_items: Optional[List[int]] = []
    top_k: Optional[int] = 10

class SimilarItemsRequest(BaseModel):
    item_id: int
    top_k: Optional[int] = 5

class SmartSwipeRequest(BaseModel):
    customer_id: str
    swiped_items: Optional[List[int]] = []
    liked_items: Optional[List[int]] = []
    disliked_items: Optional[List[int]] = []
    top_k: Optional[int] = 5

@router.post("/swipe")
async def record_swipe(request: SwipeRequest):
    """Record a customer's swipe (like/dislike) and update their preferences"""
    try:
        recommendation_service.update_customer_preferences(
            customer_id=request.customer_id,
            item_id=request.item_id,
            liked=request.liked
        )
        
        action = "liked" if request.liked else "disliked"
        logger.info(f"Customer {request.customer_id} {action} item {request.item_id}")
        
        return {
            "success": True,
            "message": f"Preferences updated - you {action} this item!",
            "customer_id": request.customer_id,
            "item_id": request.item_id,
            "action": action
        }
    except Exception as e:
        logger.error(f"Error recording swipe: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/recommendations")
async def get_recommendations(request: RecommendationRequest):
    """Get personalized recommendations for a customer based on their swipe history"""
    try:
        recommendations = recommendation_service.get_recommendations(
            customer_id=request.customer_id,
            exclude_items=request.exclude_items,
            top_k=request.top_k
        )
        
        logger.info(f"Generated {len(recommendations)} recommendations for customer {request.customer_id}")
        
        return {
            "success": True,
            "customer_id": request.customer_id,
            "recommendations": recommendations,
            "total_count": len(recommendations)
        }
    except Exception as e:
        logger.error(f"Error getting recommendations: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/recommendations/{customer_id}")
async def get_recommendations_simple(customer_id: str, exclude_items: str = "", top_k: int = 10):
    """Simple GET endpoint for recommendations"""
    try:
        exclude_list = []
        if exclude_items:
            exclude_list = [int(x.strip()) for x in exclude_items.split(",") if x.strip().isdigit()]
        
        recommendations = recommendation_service.get_recommendations(
            customer_id=customer_id,
            exclude_items=exclude_list,
            top_k=top_k
        )
        
        return {
            "success": True,
            "customer_id": customer_id,
            "recommendations": recommendations,
            "total_count": len(recommendations)
        }
    except Exception as e:
        logger.error(f"Error getting recommendations: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/similar-items")
async def get_similar_items(request: SimilarItemsRequest):
    """Get items similar to a given item (ingredient-based similarity)"""
    try:
        similar_items = recommendation_service.get_similar_items(
            item_id=request.item_id,
            top_k=request.top_k
        )
        
        logger.info(f"Found {len(similar_items)} similar items for item {request.item_id}")
        
        return {
            "success": True,
            "item_id": request.item_id,
            "similar_items": similar_items,
            "total_count": len(similar_items)
        }
    except Exception as e:
        logger.error(f"Error getting similar items: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/similar-items/{item_id}")
async def get_similar_items_simple(item_id: int, top_k: int = 5):
    """Simple GET endpoint for similar items"""
    try:
        similar_items = recommendation_service.get_similar_items(
            item_id=item_id,
            top_k=top_k
        )
        
        return {
            "success": True,
            "item_id": item_id,
            "similar_items": similar_items,
            "total_count": len(similar_items)
        }
    except Exception as e:
        logger.error(f"Error getting similar items: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/explain/{customer_id}/{item_id}")
async def explain_recommendation(customer_id: str, item_id: int):
    """Explain why an item was recommended to a customer"""
    try:
        explanation = recommendation_service.explain_recommendation(
            customer_id=customer_id,
            item_id=item_id
        )
        
        return {
            "success": True,
            "customer_id": customer_id,
            "item_id": item_id,
            "explanation": explanation
        }
    except Exception as e:
        logger.error(f"Error explaining recommendation: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/customer-insights/{customer_id}")
async def get_customer_insights(customer_id: str):
    """Get comprehensive insights about customer's preferences from both orders and swipes"""
    try:
        insights = recommendation_service.get_customer_insights(customer_id)
        
        return {
            "success": True,
            "insights": insights
        }
    except Exception as e:
        logger.error(f"Error getting customer insights: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/customer-profile/{customer_id}")
async def get_customer_profile(customer_id: str):
    """Get customer's learned preferences profile"""
    try:
        customer_vector = recommendation_service.get_customer_preference_vector(customer_id)
        
        # Analyze the preference vector to understand customer's taste profile
        profile_analysis = {
            "customer_id": customer_id,
            "has_preferences": customer_id in recommendation_service.customer_preferences,
            "preference_strength": float(np.linalg.norm(customer_vector)),
            "top_categories": []
        }
        
        # Analyze which ingredient categories they prefer
        if customer_id in recommendation_service.customer_preferences:
            # Get category preferences (first 7 dimensions are categories)
            category_prefs = customer_vector[:7]
            categories = list(recommendation_service.processor.ingredient_categories.keys())
            
            category_scores = [(categories[i], float(category_prefs[i])) for i in range(len(categories))]
            category_scores.sort(key=lambda x: abs(x[1]), reverse=True)
            
            profile_analysis["top_categories"] = category_scores[:3]
        
        return {
            "success": True,
            "profile": profile_analysis
        }
    except Exception as e:
        logger.error(f"Error getting customer profile: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/menu-analysis")
async def get_menu_analysis():
    """Get analysis of the menu items and their ingredient relationships"""
    try:
        # Analyze ingredient frequency
        ingredient_counts = {}
        for item in recommendation_service.processor.ingredient_vocabulary:
            ingredient_counts[item] = ingredient_counts.get(item, 0) + 1
        
        # Get most common ingredients
        common_ingredients = sorted(ingredient_counts.items(), key=lambda x: x[1], reverse=True)[:10]
        
        # Get item categories
        item_categories = {}
        for item in SAMPLE_MENU_ITEMS:
            name = item['name'].lower()
            if 'taco' in name:
                category = 'tacos'
            elif 'burrito' in name:
                category = 'burritos'
            elif 'quesadilla' in name:
                category = 'quesadillas'
            elif 'bowl' in name:
                category = 'bowls'
            elif 'breakfast' in name:
                category = 'breakfast'
            else:
                category = 'other'
            
            item_categories[category] = item_categories.get(category, 0) + 1
        
        return {
            "success": True,
            "analysis": {
                "total_items": len(recommendation_service.item_vectors),
                "unique_ingredients": len(recommendation_service.processor.ingredient_vocabulary),
                "common_ingredients": common_ingredients,
                "item_categories": item_categories,
                "ingredient_categories": list(recommendation_service.processor.ingredient_categories.keys())
            }
        }
    except Exception as e:
        logger.error(f"Error getting menu analysis: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/dynamic-swipe-recommendations")
async def get_dynamic_swipe_recommendations(request: RecommendationRequest):
    """Get smart recommendations for Tinder swipe that adapt based on previous swipes in this session"""
    try:
        # Get fresh recommendations that exclude items already swiped on
        recommendations = recommendation_service.get_recommendations(
            customer_id=request.customer_id,
            exclude_items=request.exclude_items,
            top_k=request.top_k
        )
        
        # Add swipe session context
        swipe_context = {
            "session_swipes": len(request.exclude_items) if request.exclude_items else 0,
            "learning_active": True,
            "recommendations_type": "dynamic_adaptive"
        }
        
        logger.info(f"Generated {len(recommendations)} dynamic swipe recommendations for customer {request.customer_id}")
        
        return {
            "success": True,
            "customer_id": request.customer_id,
            "recommendations": recommendations,
            "total_count": len(recommendations),
            "swipe_context": swipe_context
        }
    except Exception as e:
        logger.error(f"Error getting dynamic swipe recommendations: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/smart-next-swipe/{customer_id}")
async def get_smart_next_swipe(customer_id: str, swiped_items: str = "", liked_items: str = "", top_k: int = 5):
    """Get the next best items to show for swiping based on what they've already swiped"""
    try:
        # Parse swiped items
        exclude_list = []
        if swiped_items:
            exclude_list = [int(x.strip()) for x in swiped_items.split(",") if x.strip().isdigit()]
        
        # Parse liked items for context
        liked_list = []
        if liked_items:
            liked_list = [int(x.strip()) for x in liked_items.split(",") if x.strip().isdigit()]
        
        # Get recommendations excluding already swiped items
        recommendations = recommendation_service.get_recommendations(
            customer_id=customer_id,
            exclude_items=exclude_list,
            top_k=top_k
        )
        
        # Add intelligence about why these items were chosen
        swipe_intelligence = {
            "items_swiped": len(exclude_list),
            "items_liked": len(liked_list),
            "learning_progress": min(len(exclude_list) * 10, 100),  # Progress percentage
            "recommendation_strategy": "adaptive_learning"
        }
        
        # If they've liked items, add context about similarity
        if liked_list and recommendations:
            for rec in recommendations:
                # Check if this recommendation is similar to liked items
                similarity_to_liked = []
                for liked_id in liked_list:
                    similar_items = recommendation_service.get_similar_items(liked_id, top_k=3)
                    if any(item['item_id'] == rec['item_id'] for item in similar_items):
                        similarity_to_liked.append(liked_id)
                
                if similarity_to_liked:
                    rec['similar_to_liked'] = similarity_to_liked
        
        return {
            "success": True,
            "customer_id": customer_id,
            "next_recommendations": recommendations,
            "swipe_intelligence": swipe_intelligence
        }
    except Exception as e:
        logger.error(f"Error getting smart next swipe: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/smart-swipe-recommendations")
async def get_smart_swipe_recommendations(request: SmartSwipeRequest):
    """Get intelligent Tinder swipe recommendations that adapt based on session behavior"""
    try:
        recommendations = recommendation_service.get_smart_swipe_recommendations(
            customer_id=request.customer_id,
            swiped_items=request.swiped_items,
            liked_items=request.liked_items,
            disliked_items=request.disliked_items,
            top_k=request.top_k
        )
        
        # Add session intelligence
        session_stats = {
            "total_swiped": len(request.swiped_items) if request.swiped_items else 0,
            "total_liked": len(request.liked_items) if request.liked_items else 0,
            "total_disliked": len(request.disliked_items) if request.disliked_items else 0,
            "learning_phase": "exploration" if not request.liked_items else "refinement",
            "recommendation_strategy": "adaptive_smart_swipe"
        }
        
        logger.info(f"Generated {len(recommendations)} smart swipe recommendations for customer {request.customer_id}")
        
        return {
            "success": True,
            "customer_id": request.customer_id,
            "recommendations": recommendations,
            "session_stats": session_stats,
            "total_count": len(recommendations)
        }
    except Exception as e:
        logger.error(f"Error getting smart swipe recommendations: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Import numpy for customer profile analysis
import numpy as np
from ml.real_ingredient_processor import SAMPLE_MENU_ITEMS 