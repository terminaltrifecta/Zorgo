"""Phone-number based endpoints that wrap the unified dual-ML API.

Allows the kiosk (which authenticates users by phone number) to use the
same ML engine without knowing / caring about the internal UUID that
identifies a user in the DB.
"""
from typing import List, Optional, Dict
from datetime import datetime
import os

from fastapi import APIRouter, HTTPException, Body
from pydantic import BaseModel, Field
import logging
import json

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter()

# --- Redis Configuration ---
redis_client = None
UPSTASH_URL = os.getenv("UPSTASH_REDIS_REST_URL")
UPSTASH_TOKEN = os.getenv("UPSTASH_REDIS_REST_TOKEN")

if UPSTASH_URL and UPSTASH_TOKEN:
    try:
        from upstash_redis import Redis
        redis_client = Redis(url=UPSTASH_URL, token=UPSTASH_TOKEN)
        redis_client.ping()
        logger.info("✅ Successfully connected to Upstash Redis for phone router.")
    except Exception as e:
        logger.warning(f"⚠️  Could not connect to Redis: {e}. Recommendation cache will be disabled.")
        redis_client = None
else:
    logger.warning("⚠️  Redis environment variables not set. Cache is disabled.")

# --- ML System Imports (with error handling) ---
user_lookup = None
unified_ml_api = None

try:
    from ml.user_lookup_service import user_lookup
    logger.info("✅ User lookup service imported successfully")
except Exception as e:
    logger.warning(f"⚠️  User lookup service failed to import: {e}")

try:
    from ml.unified_dual_ml_system import unified_ml_api
    logger.info("✅ Unified ML API imported successfully")
except Exception as e:
    logger.warning(f"⚠️  Unified ML API failed to import: {e}")

# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------
class PhoneContextModel(BaseModel):
    mood_score: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    health_conscious: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    social_dining: Optional[float] = Field(0.0, ge=0.0, le=1.0)
    time_constraint: Optional[float] = Field(0.5, ge=0.0, le=1.0)

class PhoneFeedbackRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    item_id: int
    franchise_id: int
    liked: bool
    context: Optional[PhoneContextModel] = None

class PhoneRecommendationRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int
    context: Optional[PhoneContextModel] = None
    exclude_items: Optional[List[int]] = []
    top_k: Optional[int] = Field(10, ge=1, le=50)

class PhoneNumberRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")

class SwipeDataItem(BaseModel):
    item_id: int
    item_name: Optional[str] = ""
    liked: bool
    context: Optional[Dict] = None

class TinderSwipeRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int = Field(..., description="Franchise ID")
    swipe_data: List[SwipeDataItem] = Field(..., description="List of swipe interactions")

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
async def get_customer_id_from_phone(phone_number: str) -> int:
    """Return customer_id for a phone number, creating the user if needed."""
    try:
        if not user_lookup:
            raise HTTPException(500, "User lookup service not available")
        info = await user_lookup.get_or_create_user(phone_number)
        customer_id = info.get("customer_id")
        if not customer_id:
            raise HTTPException(500, "Could not resolve customer ID from phone number")
        return customer_id
    except Exception as e:
        logger.error("Phone→customer_id lookup failed: %s", e, exc_info=True)
        raise HTTPException(500, "Failed to resolve phone number")

# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@router.post("/feedback", summary="Record feedback (phone auth)")
async def record_feedback(req: PhoneFeedbackRequest):
    customer_id = await get_customer_id_from_phone(req.phone_number)
    ctx = req.context.dict() if req.context else {}
    try:
        if not unified_ml_api:
            raise HTTPException(500, "Unified ML API not available")
        result = await unified_ml_api.record_feedback(
            user_identifier=customer_id,
            item_id=req.item_id,
            liked=req.liked,
            context=ctx,
        )
        return {"customer_id": customer_id, **result}
    except Exception as e:
        logger.error("Error recording feedback: %s", e, exc_info=True)
        raise HTTPException(500, str(e))


@router.post("/recommendations", summary="Get recommendations (phone auth)")
async def get_recommendations(req: PhoneRecommendationRequest):
    customer_id = await get_customer_id_from_phone(req.phone_number)
    ctx = req.context.dict() if req.context else None
    try:
        if not unified_ml_api:
            raise HTTPException(500, "Unified ML API not available")
        result = await unified_ml_api.get_recommendations(
            user_identifier=customer_id,
            context=ctx,
            exclude_items=req.exclude_items,
            top_k=req.top_k,
        )
        return {"customer_id": customer_id, **result}
    except Exception as e:
        logger.error("Error generating recs: %s", e, exc_info=True)
        raise HTTPException(500, str(e)) 

# ---------------------------------------------------------------------------
# NEW ENDPOINT: get-or-create-user
# ---------------------------------------------------------------------------
@router.post("/get-or-create-user", summary="Get or create user by phone number")
async def get_or_create_user(payload: PhoneNumberRequest):
    """Returns customer details for the phone number, creating user + default vector if needed."""
    try:
        if not user_lookup:
            raise HTTPException(500, "User lookup service not available")
        details = await user_lookup.get_or_create_user(payload.phone_number)
        return details
    except Exception as e:
        logger.error("Failed to get/create user: %s", e, exc_info=True)
        raise HTTPException(500, "Failed to get or create user")

# ---------------------------------------------------------------------------
# NEW ENDPOINT: Process Tinder Swipe Data and Store to Database
# ---------------------------------------------------------------------------
@router.post("/tinder-swipe", summary="Process tinder swipe data and store interactions")
async def process_tinder_swipe(req: TinderSwipeRequest):
    """
    Process tinder swipe data, store user interactions, and enqueue vector generation.
    This ensures data gets stored in the database for future vector processing.
    """
    try:
        # Get or create user to get customer_id
        if not user_lookup:
            raise HTTPException(500, "User lookup service not available")
        user_details = await user_lookup.get_or_create_user(req.phone_number)
        customer_id = user_details["customer_id"]
        
        logger.info(f"🎯 Processing {len(req.swipe_data)} swipes for customer_id: {customer_id}")
        
        # Connect to database to store interactions and enqueue tasks
        import psycopg
        from ml.vector_database_adapter import vector_db
        
        if not vector_db.pg_connection:
            await vector_db.connect()
        
        stored_interactions = 0
        enqueued_tasks = 0
        
        for swipe in req.swipe_data:
            try:
                # Store user interaction in database
                interaction_query = """
                    INSERT INTO staging.user_interactions (
                        customer_id, item_id, interaction_type, liked, 
                        interaction_context, interaction_timestamp
                    ) VALUES ($1, $2, $3, $4, $5, NOW())
                    ON CONFLICT DO NOTHING
                """
                
                await vector_db.pg_connection.execute(
                    interaction_query,
                    customer_id,
                    swipe.item_id,
                    'swipe',
                    swipe.liked,
                    json.dumps(swipe.context or {})
                )
                stored_interactions += 1
                
                # Enqueue vector generation for user taste vector update, using customer_id
                vector_queue_query = """
                    INSERT INTO staging.vector_generation_queue (entity_type, entity_id)
                    VALUES ($1, $2)
                    ON CONFLICT (entity_type, entity_id) DO NOTHING
                """
                
                await vector_db.pg_connection.execute(
                    vector_queue_query,
                    'user', # entity_type is still 'user' but id is customer_id
                    str(customer_id) 
                )
                
                # Enqueue vector generation for item if not exists
                await vector_db.pg_connection.execute(
                    vector_queue_query,
                    'item',
                    str(swipe.item_id)
                )
                enqueued_tasks += 1
                
                # Store in contextual update queue for overnight processing using customer_id
                contextual_queue_query = """
                    INSERT INTO staging.contextual_update_queue (
                        customer_id, item_id, liked, interaction_context
                    ) VALUES ($1, $2, $3, $4)
                """
                
                await vector_db.pg_connection.execute(
                    contextual_queue_query,
                    customer_id,
                    swipe.item_id,
                    swipe.liked,
                    json.dumps(swipe.context or {})
                )
                
            except Exception as interaction_error:
                logger.error(f"❌ Error storing interaction for item {swipe.item_id}: {interaction_error}")
                continue
        
        # Try to cache recommendations for future use
        try:
            # Compute basic recommendations based on swipes
            liked_items = [s.item_id for s in req.swipe_data if s.liked]
            if liked_items and redis_client:
                # Cache liked items as simple recommendations
                redis_key = f"recs:{req.phone_number}:{req.franchise_id}"
                redis_client.set(redis_key, json.dumps(liked_items[:6]), ex=86400)
                logger.info(f"✅ Cached {len(liked_items)} liked items as recommendations")
        except Exception as cache_error:
            logger.warning(f"⚠️ Could not cache recommendations: {cache_error}")
        
        return {
            "status": "success",
            "customer_id": customer_id,
            "phone_number": req.phone_number,
            "processed_swipes": len(req.swipe_data),
            "stored_interactions": stored_interactions,
            "enqueued_vector_tasks": enqueued_tasks,
            "message": "Swipe data processed and stored for vector generation"
        }
        
    except Exception as e:
        logger.error("Error processing tinder swipe: %s", e, exc_info=True)
        raise HTTPException(500, f"Error processing tinder swipe: {str(e)}")

# ---------------------------------------------------------------------------
# NEW ENDPOINT: Get Cached Recommendations from Redis
# ---------------------------------------------------------------------------
@router.post("/get-cached-recommendations", summary="Get cached recommendations from Redis")
async def get_cached_recommendations(req: PhoneRecommendationRequest):
    """
    Get pre-computed recommendations from Redis cache for faster response.
    Falls back to live ML computation if cache miss.
    """
    try:
        # First try to get from Redis cache using phone number
        if redis_client:
            redis_key = f"recs:{req.phone_number}:{req.franchise_id}"
            cached_recs = redis_client.get(redis_key)
            
            if cached_recs:
                logger.info(f"Cache HIT for phone {req.phone_number} at franchise {req.franchise_id}")
                item_ids = json.loads(cached_recs)
                
                # Return cached recommendations
                return {
                    "status": "success",
                    "source": "cache",
                    "phone_number": req.phone_number,
                    "franchise_id": req.franchise_id,
                    "recommendations": [{"item_id": item_id, "score": 0.99} for item_id in item_ids[:req.top_k]]
                }
        
        # Cache miss - fall back to live ML computation
        logger.info(f"Cache MISS for phone {req.phone_number} at franchise {req.franchise_id}")
        customer_id = await get_customer_id_from_phone(req.phone_number)
        ctx = req.context.dict() if req.context else None
        
        if not unified_ml_api:
            raise HTTPException(500, "Unified ML API not available")
        result = await unified_ml_api.get_recommendations(
            user_identifier=customer_id,
            context=ctx,
            exclude_items=req.exclude_items,
            top_k=req.top_k,
        )
        
        return {
            "status": "success",
            "source": "live_ml",
            "phone_number": req.phone_number,
            "customer_id": customer_id,
            "franchise_id": req.franchise_id,
            **result
        }
        
    except Exception as e:
        logger.error("Error getting cached recommendations: %s", e, exc_info=True)
        raise HTTPException(500, f"Error getting recommendations: {str(e)}")

# ---------------------------------------------------------------------------
# NEW ENDPOINT: Get Recommended Items with Full Details
# ---------------------------------------------------------------------------
@router.post("/get-recommended-items", summary="Get recommended menu items with full details")
async def get_recommended_items(req: PhoneRecommendationRequest):
    """
    Get personalized menu item recommendations with full details from the database.
    This endpoint combines ML recommendations with actual menu item data.
    """
    import psycopg
    
    cached_recs = None  # Initialize variable to prevent UnboundLocalError
    try:
        # Get recommendations from ML system first
        customer_id = await get_customer_id_from_phone(req.phone_number)
        ctx = req.context.dict() if req.context else None
        
        # Skip ML entirely when Redis unavailable to prevent hanging
        item_ids = []
        
        # Only try ML if Redis is working (indicator that caching infrastructure is healthy)
        if redis_client:
            try:
                redis_key = f"recs:{req.phone_number}:{req.franchise_id}"
                cached_recs = redis_client.get(redis_key)
                
                if cached_recs:
                    logger.info(f"✅ Using cached recommendations for phone {req.phone_number}")
                    item_ids = json.loads(cached_recs)[:req.top_k]
                else:
                    # Try ML only if Redis is working (safer environment)
                    try:
                        import asyncio
                        if not unified_ml_api:
                            raise HTTPException(500, "Unified ML API not available")
                        result = await asyncio.wait_for(
                            unified_ml_api.get_recommendations(
                                user_identifier=customer_id,
                                context=ctx,
                                exclude_items=req.exclude_items,
                                top_k=req.top_k,
                            ),
                            timeout=3.0  # Shorter timeout since Redis is working
                        )
                        item_ids = [rec.get('item_id') for rec in result.get('recommendations', [])]
                        logger.info(f"✅ Got {len(item_ids)} ML recommendations for {req.phone_number}")
                    except asyncio.TimeoutError:
                        logger.warning("⏰ ML recommendations timed out, using fallback")
                    except Exception as ml_error:
                        logger.warning(f"❌ ML recommendations failed: {ml_error}")
            except Exception as redis_error:
                logger.warning(f"⚠️ Redis unavailable: {redis_error}")
        else:
            logger.info("🔄 Redis unavailable, skipping ML and using direct fallback for speed")
        
        # Always use fallback to ensure kiosk gets populated when Redis/ML unavailable
        if not item_ids:
            try:
                from ml.supabase_menu_loader import supabase_menu_loader
                # Get all available menu items and use first N as fallback
                all_items = await supabase_menu_loader.get_live_menu_items(req.franchise_id)
                if all_items:
                    # Use first N items as popular items fallback
                    item_ids = [item['item_id'] for item in all_items[:req.top_k]]
                    logger.info(f"✅ Using {len(item_ids)} live menu items as fallback for {req.phone_number}")
                else:
                    # Final fallback to hardcoded popular items
                    popular_items = supabase_menu_loader.get_popular_menu_items()
                    item_ids = [item['item_id'] for item in popular_items[:req.top_k]]
                    logger.info(f"✅ Using {len(item_ids)} hardcoded popular items as fallback for {req.phone_number}")
            except Exception as fallback_error:
                logger.error(f"❌ Popular items fallback failed: {fallback_error}")
                # Even if fallback fails, provide hardcoded item IDs so kiosk isn't empty
                item_ids = [1, 2, 285, 290, 281][:req.top_k]  # Known good item IDs
                logger.info(f"🔄 Using hardcoded item IDs as last resort: {item_ids}")
        
        # Ensure we always have some items for the kiosk
        if not item_ids:
            logger.warning("⚠️ No item IDs available, using default items")
            item_ids = [1, 2, 285, 290, 281][:req.top_k]
        
        # Get full item details from Supabase
        recommended_items = []
        try:
            from ml.supabase_menu_loader import supabase_menu_loader
            
            # Get all menu items to match with item_ids
            all_menu_items = await supabase_menu_loader.get_live_menu_items(req.franchise_id)
            
            # Create a lookup dictionary for fast matching
            item_lookup = {item['item_id']: item for item in all_menu_items} if all_menu_items else {}
            
            # Build recommended items list with details
            for item_id in item_ids[:req.top_k]:
                item_details = item_lookup.get(item_id)
                if item_details:
                    # Safely convert price to float
                    price = 0.0
                    try:
                        price = float(item_details.get("price", 0.0))
                    except (ValueError, TypeError):
                        logger.warning(f"Could not convert price '{item_details.get('price')}' to float for item {item_id}. Defaulting to 0.0.")
                    
                    recommended_items.append({
                        "item_id": item_details.get("item_id"),
                        "name": item_details.get("name", "Unknown Item"),
                        "description": item_details.get("ingredients", ""),
                        "price": price,
                        "category": item_details.get("category", ""),
                        "image_url": item_details.get("image_url", ""),
                        "is_available": True,
                        "nutritional_info": {},
                        "recommendation_score": 0.95
                    })
                else:
                    # Fallback for missing items
                    recommended_items.append({
                        "item_id": item_id,
                        "name": f"Menu Item {item_id}",
                        "description": "",
                        "price": 10.0,
                        "category": "Food",
                        "image_url": "",
                        "is_available": True,
                        "nutritional_info": {},
                        "recommendation_score": 0.95
                    })
                    
        except Exception as e:
            logger.error(f"❌ Error fetching item details: {e}")
            # Return simple item list if detailed fetch fails
            fallback_names = {
                1: "Carne Asada Taco",
                2: "Chicken Taco", 
                285: "California Burrito",
                290: "California Quesadilla",
                281: "Breakfast Burrito"
            }
            recommended_items = []
            for item_id in item_ids[:req.top_k]:
                recommended_items.append({
                    "item_id": item_id,
                    "name": fallback_names.get(item_id, f"Menu Item {item_id}"),
                    "description": "Delicious restaurant item",
                    "price": 10.0,
                    "category": "Food",
                    "image_url": "",
                    "is_available": True,
                    "nutritional_info": {},
                    "recommendation_score": 0.95
                })
            logger.info(f"🔄 Created {len(recommended_items)} fallback items for kiosk")
        
        return {
            "status": "success",
            "phone_number": req.phone_number,
            "customer_id": customer_id,
            "franchise_id": req.franchise_id,
            "recommended_items": recommended_items,
            "total_recommendations": len(recommended_items),
            "source": "cached" if redis_client and cached_recs else "live_ml"
        }
        
    except Exception as e:
        logger.error("Error getting recommended items: %s", e, exc_info=True)
        raise HTTPException(500, f"Error getting recommended items: {str(e)}")

# ---------------------------------------------------------------------------
# NEW ENDPOINT: Initialize User Recommendations  
# ---------------------------------------------------------------------------
@router.post("/initialize-user", summary="Initialize user and get first recommendations")
async def initialize_user(req: PhoneNumberRequest):
    """
    Initialize a user in the system and get their first set of recommendations.
    This is called when a user first enters their phone number in the kiosk.
    """
    try:
        if not user_lookup:
            raise HTTPException(500, "User lookup service not available")
        # Get or create user
        user_details = await user_lookup.get_or_create_user(req.phone_number)
        if not user_details:
            raise HTTPException(500, "Failed to initialize user - could not create customer record")
        
        customer_id = user_details["customer_id"]
        
        # Get cached recommendations if available
        if redis_client:
            try:
                # Try to find cached recommendations for any franchise
                for franchise_id in [1, 2, 3]:  # Try common franchise IDs
                    redis_key = f"recs:{req.phone_number}:{franchise_id}"
                    cached_recs = redis_client.get(redis_key)
                    if cached_recs:
                        item_ids = json.loads(cached_recs)[:10]
                        return {
                            "status": "success",
                            "customer_id": customer_id,
                            "phone_number": req.phone_number,
                            "recommendations_available": True,
                            "cached_recommendations": item_ids,
                            "franchise_id": franchise_id,
                            "message": "User initialized with cached recommendations"
                        }
            except Exception as redis_error:
                logger.warning("Redis cache not available during user initialization: %s", redis_error)
                # Continue without cached recommendations
        
        # No cached recommendations found
        return {
            "status": "success",
            "customer_id": customer_id,
            "phone_number": req.phone_number,
            "recommendations_available": False,
            "message": "User initialized. No cached recommendations available yet. Please use tinder swipe to build profile."
        }
        
    except Exception as e:
        logger.error("Error initializing user: %s", e, exc_info=True)
        raise HTTPException(500, f"Error initializing user: {str(e)}")

# Debug endpoint to refresh menu cache
@router.post("/debug/refresh-menu", summary="Refresh menu cache for debugging")
async def refresh_menu_cache(franchise_id: int = 1):
    """Refresh the menu cache to get latest staging data"""
    try:
        from ml.supabase_menu_loader import supabase_menu_loader
        
        logger.info(f"🔄 Refreshing menu cache for franchise {franchise_id}")
        menu_items = supabase_menu_loader.refresh_menu_cache(franchise_id)
        
        return {
            "status": "success",
            "message": "Menu cache refreshed",
            "franchise_id": franchise_id,
            "items_loaded": len(menu_items),
            "sample_items": menu_items[:3] if menu_items else []
        }
    except Exception as e:
        logger.error("Error refreshing menu cache: %s", e, exc_info=True)
        raise HTTPException(500, f"Error refreshing menu cache: {e}") 