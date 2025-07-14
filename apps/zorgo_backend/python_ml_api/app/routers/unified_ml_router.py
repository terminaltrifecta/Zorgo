"""
Unified Dual-ML API Router
FastAPI endpoints for the combined ingredient + chemical ML system
with taste personality clustering
UPDATED: Now uses live Supabase menu data!
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel, Field
from typing import Dict, List, Optional
import asyncio
from datetime import datetime
import logging
import os
import json
from upstash_redis import Redis
import psycopg

# --- DB Configuration ---
DB_URL = os.getenv("DATABASE_URL")

# --- Redis Configuration ---
UPSTASH_URL = os.getenv("UPSTASH_REDIS_REST_URL")
UPSTASH_TOKEN = os.getenv("UPSTASH_REDIS_REST_TOKEN")
redis_client = None
if UPSTASH_URL and UPSTASH_TOKEN:
    try:
        redis_client = Redis(url=UPSTASH_URL, token=UPSTASH_TOKEN)
        redis_client.ping()
        logging.info("Successfully connected to Upstash Redis for API.")
    except Exception as e:
        logging.warning(f"Could not connect to Redis: {e}. Recommendation cache will be disabled.")
else:
    logging.warning("Redis environment variables not set. Cache is disabled.")

# --- DB Helper for Enqueueing ---
async def enqueue_contextual_update(user_id: str, item_id: int, liked: bool, context: dict):
    """
    Connects to the database and inserts a new job into the contextual update queue.
    """
    if not DB_URL:
        logging.error("DATABASE_URL is not set. Cannot enqueue contextual update.")
        return
    
    query = """
    INSERT INTO staging.contextual_update_queue (user_id, item_id, liked, interaction_context)
    VALUES (%s, %s, %s, %s);
    """
    try:
        # Use a new connection for this async task to avoid blocking
        async with await psycopg.AsyncConnection.connect(DB_URL) as aconn:
            async with aconn.cursor() as acur:
                await acur.execute(query, (user_id, item_id, liked, json.dumps(context or {})))
        logging.info(f"Successfully enqueued contextual update for user {user_id}, item {item_id}")
    except Exception as e:
        logging.error(f"Failed to enqueue contextual update: {e}", exc_info=True)

# Import our unified ML system
from ml.unified_dual_ml_system import unified_ml_api
from ml.supabase_menu_loader import supabase_menu_loader

logger = logging.getLogger(__name__)

router = APIRouter()

# Pydantic models for request/response validation
class ContextModel(BaseModel):
    """Context information for recommendations"""
    mood_score: Optional[float] = Field(0.5, ge=0.0, le=1.0, description="Mood score (0=bad, 1=great)")
    health_conscious: Optional[float] = Field(0.5, ge=0.0, le=1.0, description="Health consciousness (0=indulgent, 1=healthy)")
    social_dining: Optional[float] = Field(0.0, ge=0.0, le=1.0, description="Social dining context (0=alone, 1=group)")
    time_constraint: Optional[float] = Field(0.5, ge=0.0, le=1.0, description="Time constraint (0=rushed, 1=leisurely)")

class FeedbackRequest(BaseModel):
    """User feedback request"""
    user_id: str = Field(..., description="User identifier")
    item_id: int = Field(..., description="Menu item ID")
    liked: bool = Field(..., description="Whether user liked the item")
    context: Optional[ContextModel] = Field(None, description="Contextual information")

class RecommendationRequest(BaseModel):
    """Recommendation request"""
    user_id: str = Field(..., description="User identifier (UUID)")
    franchise_id: int = Field(..., description="The franchise for which to get recommendations")
    context: Optional[ContextModel] = Field(None, description="Contextual information")
    exclude_items: Optional[List[int]] = Field([], description="Items to exclude from recommendations")
    top_k: Optional[int] = Field(10, ge=1, le=50, description="Number of recommendations to return")

class PersonalityInsight(BaseModel):
    """Taste personality insight"""
    name: str
    description: str
    confidence: float
    interaction_count: int
    last_active: Optional[str]

class RecommendationResponse(BaseModel):
    """Recommendation response"""
    recommendations: List[Dict]
    active_personality: Dict
    metadata: Dict

@router.post("/feedback", 
            summary="Record user feedback",
            description="Record user's like/dislike for an item with contextual information")
async def record_feedback(request: FeedbackRequest, background_tasks: BackgroundTasks) -> Dict:
    """
    Record user feedback with contextual information.
    This updates both the ingredient ML and chemical ML systems,
    and contributes to taste personality clustering.

    It now also enqueues a background job to process contextual and meta vector updates.
    """
    try:
        # Convert context to dict if provided
        context_dict = request.context.dict() if request.context else {}
        
        # This is the original, fast-responding part of the feedback
        result = await unified_ml_api.record_feedback(
            user_identifier=request.user_id,
            item_id=request.item_id,
            liked=request.liked,
            context=context_dict
        )
        
        # --- NEW: Enqueue the deep processing task in the background ---
        background_tasks.add_task(
            enqueue_contextual_update,
            request.user_id,
            request.item_id,
            request.liked,
            context_dict
        )

        logger.info(f"Recorded feedback for user {request.user_id} and enqueued deep processing task.")
        return result
        
    except Exception as e:
        logger.error(f"Error recording feedback: {e}")
        raise HTTPException(status_code=500, detail=f"Error recording feedback: {str(e)}")

@router.post("/recommendations",
            response_model=RecommendationResponse,
            summary="Get unified ML recommendations",
            description="Get personalized recommendations using both ingredient and chemical ML. Results are cached.")
async def get_recommendations(request: RecommendationRequest) -> RecommendationResponse:
    """
    Get personalized recommendations using the unified dual-ML system.

    This endpoint first attempts to fetch pre-computed recommendations from the Redis
    cache for maximum speed. If no cached result is found (a cache miss), it
    falls back to the live ML models to compute the recommendations in real-time.
    """
    # 1. Attempt to fetch from Redis Cache
    if redis_client:
        try:
            redis_key = f"recs:{request.user_id}:{request.franchise_id}"
            cached_recs = redis_client.get(redis_key)

            if cached_recs:
                logger.info(f"Cache HIT for user {request.user_id} at franchise {request.franchise_id}")
                item_ids = json.loads(cached_recs)
                # We need to format this to match the full RecommendationResponse model
                # This is a simplified response for now.
                # In a real scenario, you might fetch item details here.
                return RecommendationResponse(
                    recommendations=[{"item_id": item_id, "name": f"Item {item_id}", "score": 0.99} for item_id in item_ids],
                    active_personality={"name": "cached_retrieval", "description": "Recommendations served from pre-computed cache.", "confidence": 1.0},
                    metadata={"source": "redis_cache", "timestamp": datetime.now().isoformat()}
                )
        except Exception as e:
            logger.error(f"Redis cache lookup failed: {e}. Falling back to live model.")

    # 2. Fallback to Live ML Model on Cache Miss or Redis Failure
    logger.info(f"Cache MISS for user {request.user_id} at franchise {request.franchise_id}. Using live model.")
    try:
        # Convert context to dict if provided
        context_dict = request.context.dict() if request.context else None

        result = await unified_ml_api.get_recommendations(
            user_identifier=request.user_id,
            context=context_dict,
            exclude_items=request.exclude_items,
            top_k=request.top_k
        )

        logger.info(f"Generated {len(result['recommendations'])} live recommendations for user {request.user_id}")
        return RecommendationResponse(**result)

    except Exception as e:
        logger.error(f"Error generating recommendations: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating recommendations: {str(e)}")

@router.get("/personalities/{user_id}",
           summary="Get taste personality insights",
           description="Get insights about a user's different taste personalities")
async def get_personality_insights(user_id: str) -> Dict:
    """
    Get insights about a user's taste personality clusters.
    
    Shows different "modes" of eating for the same person, such as:
    - Healthy Morning (nutritious breakfast choices)
    - Comfort Evening (indulgent dinner preferences)
    - Social Dining (group meal preferences)
    - Health Focused (clean eating mode)
    """
    try:
        insights = await unified_ml_api.get_user_personalities(user_id)
        
        logger.info(f"Retrieved personality insights for user {user_id}: {len(insights['personalities'])} personalities")
        return insights
        
    except Exception as e:
        logger.error(f"Error getting personality insights: {e}")
        raise HTTPException(status_code=500, detail=f"Error getting personality insights: {str(e)}")

@router.post("/refresh-menu",
            summary="Refresh menu data from Supabase",
            description="Force refresh menu items from Supabase database across all ML systems")
async def refresh_menu_data() -> Dict:
    """
    Refresh menu data from Supabase database.
    
    This will:
    - Fetch latest menu items from Supabase
    - Regenerate ingredient vectors
    - Clear chemical profile cache
    - Update all ML systems with fresh data
    """
    try:
        result = unified_ml_api.refresh_menu_data()
        logger.info(f"Menu data refresh result: {result['status']}")
        return result
        
    except Exception as e:
        logger.error(f"Error refreshing menu data: {e}")
        raise HTTPException(status_code=500, detail=f"Error refreshing menu data: {str(e)}")

@router.get("/menu-status",
           summary="Get menu data status",
           description="Get information about current menu data and cache status")
async def get_menu_status() -> Dict:
    """
    Get status of menu data across all systems.
    
    Shows:
    - Number of menu items loaded
    - Cache status
    - Last refresh time
    - System health
    """
    try:
        menu_items = supabase_menu_loader.get_menu_items()
        
        return {
            "status": "healthy",
            "timestamp": datetime.now().isoformat(),
            "menu_data": {
                "total_items": len(menu_items),
                "cache_valid": supabase_menu_loader._cache_valid,
                "supabase_connected": supabase_menu_loader.supabase is not None,
                "sample_items": [item["name"] for item in menu_items[:5]]  # Show first 5 items
            },
            "ml_systems": {
                "ingredient_vectors": len(unified_ml_api.ingredient_ml.item_embeddings) if hasattr(unified_ml_api.ingredient_ml, 'item_embeddings') else 0,
                "chemical_profiles_cached": len(unified_ml_api.chemical_profiles) if hasattr(unified_ml_api, 'chemical_profiles') else 0,
                "personality_users": len(unified_ml_api.user_personalities) if hasattr(unified_ml_api, 'user_personalities') else 0
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting menu status: {e}")
        return {
            "status": "error",
            "timestamp": datetime.now().isoformat(),
            "error": str(e)
        }

@router.get("/health",
           summary="Health check for unified ML system",
           description="Check if all ML components are working properly")
async def health_check() -> Dict:
    """Get health status of the unified ML system"""
    
    try:
        # Check ingredient ML system health
        ingredient_ml_status = "healthy" if hasattr(unified_ml_api.ingredient_ml, 'item_embeddings') else "error"
        
        # Check chemical ML system health (simplified version)
        chemical_client_status = "healthy" if unified_ml_api.chemical_ml else "error"
        
        # Check Supabase connection
        supabase_status = "healthy" if unified_ml_api.customer_service.supabase else "error"
        
        # Get menu status
        menu_items = supabase_menu_loader.get_menu_items()
        
        return {
            "status": "healthy",
            "timestamp": datetime.now().isoformat(),
            "supabase_connected": supabase_status == "healthy",
            "menu_items_loaded": len(menu_items),
            "components": {
                "ingredient_ml": ingredient_ml_status,
                "chemical_ml": chemical_client_status,
                "supabase": supabase_status,
                "customer_service": "healthy" if unified_ml_api.customer_service else "error"
            },
            "system_metrics": unified_ml_api.system_metrics,
            "user_interactions_tracked": len(unified_ml_api.user_interactions),
            "personalities_discovered": sum(len(personalities) for personalities in unified_ml_api.user_personalities.values())
        }
        
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return {
            "status": "error",
            "timestamp": datetime.now().isoformat(),
            "error": str(e)
        }

@router.post("/simulate-user-journey",
            summary="Simulate a user journey (for testing)",
            description="Simulate a series of user interactions to test personality clustering")
async def simulate_user_journey(user_id: str, num_interactions: int = 50) -> Dict:
    """
    Simulate a user journey with multiple interactions to test the system.
    
    This is useful for:
    - Testing personality clustering
    - Validating dual-ML recommendations
    - Demonstrating system capabilities
    """
    try:
        import random
        from datetime import datetime, timedelta
        
        # Simulate interactions over time with different contexts
        base_time = datetime.now() - timedelta(days=30)
        
        interactions_recorded = 0
        
        for i in range(num_interactions):
            # Simulate different times and contexts
            interaction_time = base_time + timedelta(
                days=random.randint(0, 30),
                hours=random.randint(6, 23),
                minutes=random.randint(0, 59)
            )
            
            # Different contexts based on time
            if interaction_time.hour < 10:  # Morning
                context = {
                    "mood_score": random.uniform(0.6, 0.9),
                    "health_conscious": random.uniform(0.7, 1.0),
                    "social_dining": random.uniform(0.0, 0.2),
                    "time_constraint": random.uniform(0.3, 0.7)
                }
            elif interaction_time.hour > 18:  # Evening
                context = {
                    "mood_score": random.uniform(0.4, 0.8),
                    "health_conscious": random.uniform(0.2, 0.6),
                    "social_dining": random.uniform(0.3, 0.8),
                    "time_constraint": random.uniform(0.6, 1.0)
                }
            else:  # Midday
                context = {
                    "mood_score": random.uniform(0.5, 0.8),
                    "health_conscious": random.uniform(0.4, 0.8),
                    "social_dining": random.uniform(0.0, 0.4),
                    "time_constraint": random.uniform(0.2, 0.6)
                }
            
            # Random item and preference
            item_id = random.choice([1, 2, 285, 290, 291, 295, 300, 310])
            liked = random.choice([True, False])
            
            # Record feedback
            await unified_ml_api.record_user_feedback(
                user_id=user_id,
                item_id=item_id,
                liked=liked,
                context=context
            )
            
            interactions_recorded += 1
            
            # Small delay to avoid overwhelming the system
            if i % 10 == 0:
                await asyncio.sleep(0.1)
        
        # Get final insights
        insights = await unified_ml_api.get_user_personalities(user_id)
        
        return {
            "status": "simulation_complete",
            "interactions_recorded": interactions_recorded,
            "personalities_discovered": len(insights["personalities"]),
            "personality_insights": insights
        }
        
    except Exception as e:
        logger.error(f"Error simulating user journey: {e}")
        raise HTTPException(status_code=500, detail=f"Error simulating user journey: {str(e)}")

@router.get("/analytics",
           summary="System analytics and performance metrics",
           description="Get detailed analytics about the unified ML system performance")
async def get_analytics() -> Dict:
    """Get system analytics and performance metrics"""
    
    try:
        # System performance metrics
        total_interactions = sum(len(interactions) for interactions in unified_ml_api.user_interactions.values())
        total_personalities = sum(len(personalities) for personalities in unified_ml_api.user_personalities.values())
        
        # Get menu status
        menu_items = supabase_menu_loader.get_menu_items()
        
        return {
            "timestamp": datetime.now().isoformat(),
            "system_overview": {
                "total_users": len(unified_ml_api.user_interactions),
                "total_interactions": total_interactions,
                "total_personalities": total_personalities,
                "menu_items_loaded": len(menu_items)
            },
            "ml_performance": unified_ml_api.system_metrics,
            "component_health": {
                "ingredient_ml": "healthy" if hasattr(unified_ml_api.ingredient_ml, 'item_embeddings') else "error",
                "chemical_ml": "healthy" if unified_ml_api.chemical_ml else "error",
                "supabase": "healthy" if unified_ml_api.customer_service.supabase else "error"
            },
            "user_engagement": {
                "active_users": len([u for u in unified_ml_api.user_interactions.keys() if len(unified_ml_api.user_interactions[u]) > 0]),
                "avg_interactions_per_user": total_interactions / max(len(unified_ml_api.user_interactions), 1),
                "clustering_enabled_users": len([u for u in unified_ml_api.user_interactions.keys() if len(unified_ml_api.user_interactions[u]) >= 20])
            }
        }
        
    except Exception as e:
        logger.error(f"Analytics failed: {e}")
        return {
            "status": "error",
            "timestamp": datetime.now().isoformat(),
            "error": str(e)
        } 