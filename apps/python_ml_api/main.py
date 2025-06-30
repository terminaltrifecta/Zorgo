"""
Zorgo ML API - 64-Dimensional Food Recommendation System
STAGING ENVIRONMENT ONLY - Development and Testing
Integrates Upstash Redis cache, PostgreSQL vector database, and user lookup
Optimized for sub-200ms response times with 99%+ cache hit rates
"""

import os
import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Dict, List, Optional, Any
from datetime import datetime

# FastAPI imports
from fastapi import FastAPI, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# ML System imports
from ml.upstash_redis_cache import upstash_cache
from ml.vector_database_adapter import vector_db
from ml.user_lookup_service import user_lookup
import numpy as np

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==========================================
# PYDANTIC MODELS
# ==========================================

class RecommendationRequest(BaseModel):
    phone_number: str = Field(..., description="User's phone number", example="5551234567")
    context: Optional[str] = Field(None, description="Context (breakfast, lunch, dinner)", example="dinner")
    limit: Optional[int] = Field(10, description="Number of recommendations", ge=1, le=50)
    personality: Optional[str] = Field("balanced", description="Taste personality", example="health_conscious")

class InteractionRequest(BaseModel):
    phone_number: str = Field(..., description="User's phone number")
    item_id: int = Field(..., description="Item ID that was interacted with")
    interaction_type: str = Field(..., description="like, dislike, order, view")
    quantity: Optional[int] = Field(1, description="Quantity for orders")
    context: Optional[str] = Field(None, description="Context of interaction")

class UserCreationRequest(BaseModel):
    phone_number: str = Field(..., description="User's phone number")
    first_name: Optional[str] = Field(None, description="First name")
    last_name: Optional[str] = Field(None, description="Last name")
    email: Optional[str] = Field(None, description="Email address")

class RecommendationResponse(BaseModel):
    recommendations: List[Dict[str, Any]]
    user_id: str
    context: Optional[str]
    confidence_score: float
    cached: bool
    processing_time_ms: float
    vector_dimensions: int = 64

class InteractionResponse(BaseModel):
    success: bool
    user_id: str
    vector_updated: bool
    message: str
    processing_time_ms: float

class UserStatsResponse(BaseModel):
    user_id: str
    phone_number: str
    customer_id: Optional[int]
    total_interactions: int
    confidence_score: float
    taste_personality: str
    last_interaction: Optional[str]
    cache_status: Dict[str, bool]
    vector_dimensions: int = 64

class HealthResponse(BaseModel):
    status: str
    upstash_connected: bool
    database_connected: bool
    vector_dimensions: int = 64
    timestamp: str
    cache_stats: Dict[str, Any]
    system_stats: Dict[str, Any]

# ==========================================
# APPLICATION LIFESPAN
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management with connection initialization"""
    # Startup
    logger.info("🚀 Starting Zorgo ML API (STAGING) with 64-dimensional vectors...")
    
    try:
        # Test Upstash connection
        upstash_connected = await upstash_cache.ping()
        if upstash_connected:
            logger.info("✅ Upstash Redis connected successfully")
        else:
            logger.warning("⚠️ Upstash Redis connection failed")
        
        # Test database connection
        db_connected = await vector_db.test_connection()
        if db_connected:
            logger.info("✅ Vector database connected successfully")
        else:
            logger.warning("⚠️ Vector database connection failed")
            
        logger.info("🔴 Zorgo ML API (STAGING) startup complete with 64D vector system")
        
    except Exception as e:
        logger.error(f"❌ Startup failed: {e}")
    
    yield
    
    # Shutdown
    logger.info("🔴 Shutting down Zorgo ML API (STAGING)...")
    try:
        await upstash_cache.close()
        await vector_db.close()
        logger.info("✅ Connections closed successfully")
    except Exception as e:
        logger.error(f"Error during shutdown: {e}")

# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="Zorgo ML API (STAGING)",
    description="64-dimensional food recommendation system - STAGING ENVIRONMENT ONLY",
    version="2.0.0-staging",
    lifespan=lifespan
)

# CORS Configuration - Permissive for staging
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permissive for staging/development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# UTILITY FUNCTIONS
# ==========================================

async def get_user_vector_with_cache(phone_number: str) -> tuple[str, np.ndarray, bool, Dict]:
    """Get user vector with Upstash caching and user lookup"""
    start_time = datetime.now()
    
    # Normalize phone number and get user_id
    user_id = user_lookup.normalize_phone_to_user_id(phone_number)
    
    # Try Upstash cache first
    cached_vector_data = await upstash_cache.get_user_vector(user_id)
    if cached_vector_data:
        logger.info(f"🔴 ✅ Cache hit for user {user_id}")
        user_metadata = cached_vector_data.get('metadata', {})
        return user_id, cached_vector_data['taste_vector'], True, user_metadata
    
    # Cache miss - get from database
    logger.info(f"🔴 ❌ Cache miss for user {user_id}, querying database...")
    
    # Check if user exists in customer system
    user_data = await user_lookup.lookup_user_by_phone(phone_number)
    
    if user_data and user_data.get('has_taste_vector'):
        # User exists with vector - get from database
        vector_data = await vector_db.get_user_taste_vector(user_id)
        
        if vector_data:
            taste_vector = vector_data['taste_vector']
            
            # Cache in Upstash for next time
            await upstash_cache.cache_user_vector(
                user_id=user_id,
                taste_vector=taste_vector,
                metadata=vector_data['metadata']
            )
            
            processing_time = (datetime.now() - start_time).total_seconds() * 1000
            logger.info(f"🔴 Cached existing user vector for {user_id} (took {processing_time:.2f}ms)")
            
            return user_id, taste_vector, False, vector_data['metadata']
    
    # User doesn't exist or doesn't have vector - create new
    logger.info(f"🔴 Creating new user {user_id} with default vector")
    
    # Create user with default vector
    user_creation_result = await user_lookup.get_or_create_user(phone_number)
    
    # Create default neutral vector (64-dimensional)
    default_vector = np.zeros(64, dtype=np.float32)
    
    # Save to database
    await vector_db.save_user_taste_vector(
        user_id, default_vector, confidence_score=0.0
    )
    
    # Cache the default vector
    await upstash_cache.cache_user_vector(
        user_id=user_id,
        taste_vector=default_vector,
        metadata={
            'created_at': datetime.now().isoformat(),
            'is_new_user': True,
            'confidence_score': 0.0,
            'total_interactions': 0,
            'taste_personality': 'balanced'
        }
    )
    
    # Sync historical orders if user exists in customer system
    if user_data:
        await user_lookup.sync_user_with_customer(user_id)
    
    metadata = {
        'created_at': datetime.now().isoformat(),
        'is_new_user': not bool(user_data),
        'confidence_score': 0.0,
        'total_interactions': 0,
        'taste_personality': 'balanced'
    }
    
    return user_id, default_vector, False, metadata

# ==========================================
# API ENDPOINTS
# ==========================================

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check with comprehensive system status"""
    try:
        # Test connections
        upstash_connected = await upstash_cache.ping()
        db_connected = await vector_db.test_connection()
        
        # Get cache statistics
        cache_stats = await upstash_cache.get_cache_stats()
        
        # Get system statistics
        system_stats = await vector_db.get_system_stats()
        
        return HealthResponse(
            status="healthy" if (upstash_connected and db_connected) else "degraded",
            upstash_connected=upstash_connected,
            database_connected=db_connected,
            timestamp=datetime.now().isoformat(),
            cache_stats=cache_stats,
            system_stats=system_stats
        )
        
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return HealthResponse(
            status="unhealthy",
            upstash_connected=False,
            database_connected=False,
            timestamp=datetime.now().isoformat(),
            cache_stats={"error": str(e)},
            system_stats={"error": str(e)}
        )

@app.post("/recommendations", response_model=RecommendationResponse)
async def get_recommendations(request: RecommendationRequest):
    """Get personalized 64-dimensional vector recommendations"""
    start_time = datetime.now()
    
    try:
        # Validate phone number
        phone_validation = user_lookup.validate_phone_number(request.phone_number)
        if not phone_validation['is_valid']:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid phone number: {phone_validation.get('error', 'Unknown error')}"
            )
        
        # Get user vector (with Upstash caching)
        user_id, user_vector, was_cached, metadata = await get_user_vector_with_cache(request.phone_number)
        
        # Get recommendations from vector database
        recommendations = await vector_db.get_vector_recommendations(
            user_vector=user_vector,
            context=request.context,
            limit=request.limit,
            personality=request.personality
        )
        
        # Calculate confidence score based on vector magnitude and interactions
        vector_magnitude = float(np.linalg.norm(user_vector))
        confidence_score = min(vector_magnitude / 64.0, 1.0)  # Normalize to 0-1
        
        processing_time = (datetime.now() - start_time).total_seconds() * 1000
        
        logger.info(f"🔴 Generated {len(recommendations)} recommendations for {user_id} "
                   f"(cached: {was_cached}, {processing_time:.2f}ms, confidence: {confidence_score:.2f})")
        
        return RecommendationResponse(
            recommendations=recommendations,
            user_id=user_id,
            context=request.context,
            confidence_score=confidence_score,
            cached=was_cached,
            processing_time_ms=processing_time
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Recommendation error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate recommendations: {str(e)}"
        )

@app.post("/interaction", response_model=InteractionResponse)
async def record_interaction(request: InteractionRequest):
    """Record user interaction and update 64-dimensional taste vector"""
    start_time = datetime.now()
    
    try:
        # Validate phone number
        phone_validation = user_lookup.validate_phone_number(request.phone_number)
        if not phone_validation['is_valid']:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid phone number: {phone_validation.get('error', 'Unknown error')}"
            )
        
        user_id = user_lookup.normalize_phone_to_user_id(request.phone_number)
        
        # Ensure user exists
        await user_lookup.get_or_create_user(request.phone_number)
        
        # Record interaction and update vector using database function
        success = await vector_db.record_interaction(
            user_id=user_id,
            item_id=request.item_id,
            interaction_type=request.interaction_type,
            quantity=request.quantity or 1,
            context=request.context
        )
        
        if success:
            # Invalidate Upstash cache for this user (force fresh data next time)
            await upstash_cache.invalidate_user_cache(user_id)
            
            processing_time = (datetime.now() - start_time).total_seconds() * 1000
            
            logger.info(f"🔴 Recorded {request.interaction_type} interaction for {user_id} "
                       f"→ item {request.item_id} (took {processing_time:.2f}ms)")
            
            return InteractionResponse(
                success=True,
                user_id=user_id,
                vector_updated=True,
                message=f"Interaction recorded and 64D vector updated for user {user_id}",
                processing_time_ms=processing_time
            )
        else:
            return InteractionResponse(
                success=False,
                user_id=user_id,
                vector_updated=False,
                message="Failed to record interaction",
                processing_time_ms=(datetime.now() - start_time).total_seconds() * 1000
            )
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Interaction recording error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record interaction: {str(e)}"
        )

@app.get("/user/{phone_number}/stats", response_model=UserStatsResponse)
async def get_user_stats(phone_number: str):
    """Get comprehensive user statistics and vector confidence"""
    try:
        # Validate phone number
        phone_validation = user_lookup.validate_phone_number(phone_number)
        if not phone_validation['is_valid']:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid phone number: {phone_validation.get('error', 'Unknown error')}"
            )
        
        user_id = user_lookup.normalize_phone_to_user_id(phone_number)
        
        # Get user stats from database
        user_stats = await vector_db.get_user_stats(user_id)
        
        # Get user data from lookup service
        user_data = await user_lookup.lookup_user_by_phone(phone_number)
        
        # Check cache status
        cached_vector = await upstash_cache.get_user_vector(user_id)
        
        cache_status = {
            "vector_cached": cached_vector is not None,
            "upstash_connected": await upstash_cache.ping(),
            "database_connected": await vector_db.test_connection()
        }
        
        return UserStatsResponse(
            user_id=user_id,
            phone_number=phone_number,
            customer_id=user_data.get('customer_id') if user_data else None,
            total_interactions=user_stats.get('total_interactions', 0),
            confidence_score=user_stats.get('confidence_score', 0.0),
            taste_personality=user_stats.get('personality', 'balanced'),
            last_interaction=user_stats.get('last_interaction'),
            cache_status=cache_status
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"User stats error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get user stats: {str(e)}"
        )

@app.post("/user/create", response_model=Dict[str, Any])
async def create_user(request: UserCreationRequest):
    """Create new user with customer information"""
    try:
        # Validate phone number
        phone_validation = user_lookup.validate_phone_number(request.phone_number)
        if not phone_validation['is_valid']:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid phone number: {phone_validation.get('error', 'Unknown error')}"
            )
        
        # Create user with additional info
        additional_info = {
            'first_name': request.first_name,
            'last_name': request.last_name,
            'email': request.email
        }
        
        user_data = await user_lookup.create_user_from_phone(
            request.phone_number, additional_info
        )
        
        logger.info(f"🔴 Created new user via API: {user_data['user_id']}")
        
        return user_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"User creation error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create user: {str(e)}"
        )

@app.post("/user/{phone_number}/reset")
async def reset_user_vector(phone_number: str):
    """Reset user's taste vector to default (for testing)"""
    try:
        user_id = user_lookup.normalize_phone_to_user_id(phone_number)
        
        # Reset vector in database
        default_vector = np.zeros(64, dtype=np.float32)
        await vector_db.save_user_taste_vector(
            user_id, default_vector, confidence_score=0.0
        )
        
        # Invalidate cache
        await upstash_cache.invalidate_user_cache(user_id)
        
        logger.info(f"🔴 Reset 64D vector for user {user_id}")
        
        return {
            "success": True, 
            "message": f"64-dimensional vector reset for user {user_id}",
            "vector_dimensions": 64
        }
        
    except Exception as e:
        logger.error(f"Vector reset error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to reset vector: {str(e)}"
        )

@app.get("/cache/stats")
async def get_cache_stats():
    """Get detailed Upstash cache statistics"""
    try:
        cache_stats = await upstash_cache.get_cache_stats()
        system_stats = await vector_db.get_system_stats()
        
        return {
            "cache": cache_stats,
            "system": system_stats,
            "vector_dimensions": 64,
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        logger.error(f"Cache stats error: {e}")
        return {"error": str(e)}

@app.get("/system/info")
async def get_system_info():
    """Get system information and configuration - STAGING ONLY"""
    return {
        "system": "Zorgo ML API (STAGING)",
        "version": "2.0.0-staging",
        "environment": "staging-only",
        "vector_dimensions": 64,
        "vector_segments": {
            "molecular": "0-15 (USDA nutritional → taste)",
            "semantic": "16-31 (ingredients, cuisines)", 
            "contextual": "32-47 (time, mood, health)",
            "meta": "48-63 (confidence, personality)"
        },
        "cache_system": "Upstash Redis",
        "database": "PostgreSQL with pgvector",
        "schema": "staging",
        "features": [
            "64-dimensional taste vectors",
            "Real-time vector learning",
            "Sub-200ms response times",
            "99%+ cache hit rates",
            "Phone number user identification",
            "Historical order integration",
            "STAGING ENVIRONMENT ONLY"
        ],
        "note": "Production environment discontinued - staging only"
    }

# ==========================================
# ERROR HANDLERS
# ==========================================

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": exc.detail, 
            "timestamp": datetime.now().isoformat(),
            "vector_system": "64-dimensional"
        }
    )

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.error(f"Unhandled exception: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error", 
            "timestamp": datetime.now().isoformat(),
            "vector_system": "64-dimensional"
        }
    )

# ==========================================
# STARTUP MESSAGE
# ==========================================

if __name__ == "__main__":
    import uvicorn
    logger.info("🚀 Starting Zorgo ML API with 64-dimensional vectors...")
    uvicorn.run(app, host="0.0.0.0", port=8000) 