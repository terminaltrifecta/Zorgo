# apps/python_ml_api/app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
from os import getenv
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# --- Import routers ---
from .routers import phone_router

app = FastAPI(
    title="ZORGO Kiosk ML API",
    description="Streamlined ML API for kiosk phone-based authentication and personalized recommendations. Features 64-dimensional taste vectors with Redis caching.",
    version="3.0.0",
)

# --- CORS Configuration ---

origins = [
    "http://localhost:3000",   # Next.js dev
    "http://localhost:8081",   # Expo native dev
    "http://localhost:19006",  # Expo web dev
    "http://localhost:19000",  # Expo Go on mobile
    "http://127.0.0.1:19006",  # Alternate Expo web
]

# Additional domain patterns – e.g. all `*.up.railway.app` subdomains (production & preview deployments)
railway_regex = getenv("RAILWAY_CORS_REGEX", r"https?://([a-zA-Z0-9_-]+\.)*up\.railway\.app")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=railway_regex,  # Covers prod & preview Railway URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- ML Model Loading on Startup ---
@app.on_event("startup")
async def startup_event():
    """
    Load ML models or other resources when the application starts.
    """
    logger.info("🚀 FastAPI application starting. Loading UNIFIED Dual-ML components...")
    logger.info("🗄️  Connecting to live Supabase database...")
    
    # Load the ML components into cache (with error handling)
    try:
        logger.info("🧠 Loading ML components into cache...")
        # Import ML components here to avoid startup crashes
        from ml.embedding_generator import ML_DATA_CACHE, load_ml_components_into_cache
        load_ml_components_into_cache()
        logger.info("✅ ML components loaded successfully!")
    except Exception as e:
        logger.warning(f"⚠️  ML components failed to load: {e}")
        logger.info("📡 API will run with limited functionality")
    
    # The unified recommendation system will initialize automatically
    # when imported, and will now use live Supabase menu data
    
    logger.info("✅ Unified Dual-ML API startup complete!")
    logger.info("🧬 Chemical ML integration ready")
    logger.info("🍽️ Ingredient ML integration ready (LIVE Supabase data!)") 
    logger.info("🎭 Taste personality clustering ready")
    logger.info("⚡ Rate-limited Open Food Facts client ready")
    logger.info("📊 Live menu data loaded from Supabase")

# --- Root Endpoint ---
@app.get("/", tags=["Root"])
async def read_root():
    """
    Root endpoint for the API.
    """
    return {
        "message": "Welcome to the ZORGO Kiosk ML API!",
        "features": [
            "Phone-based user authentication",
            "64-dimensional taste vectors (semantic, bio, contextual, meta)", 
            "Redis-cached recommendations",
            "Real-time preference learning",
            "Unified dual-ML system"
        ],
        "endpoints": [
            "POST /api/v2/phone/get-or-create-user",
            "POST /api/v2/phone/get-recommended-items",
            "POST /api/v2/phone/tinder-swipe",
            "POST /api/v2/phone/feedback",
            "GET /health"
        ],
        "version": "3.0.0"
    }

# --- Include Routers ---

# Essential kiosk router - phone-number based authentication and recommendations
app.include_router(phone_router.router, prefix="/api/v2/phone", tags=["Kiosk Phone API"])

# Health check endpoint
@app.get("/health", tags=["Health"])
async def health_check():
    # Check if environment variables are set
    env_status = {
        "DATABASE_URL": bool(getenv("DATABASE_URL")),
        "SUPABASE_URL": bool(getenv("SUPABASE_URL")),
        "SUPABASE_KEY": bool(getenv("SUPABASE_KEY")),
        "UPSTASH_REDIS_REST_URL": bool(getenv("UPSTASH_REDIS_REST_URL")),
        "UPSTASH_REDIS_REST_TOKEN": bool(getenv("UPSTASH_REDIS_REST_TOKEN"))
    }
    
    return {
        "status": "healthy", 
        "message": "Kiosk ML API is running!",
        "environment_variables": env_status,
        "features_active": [
            "phone_authentication",
            "taste_vectors_64d",
            "redis_caching" if env_status["UPSTASH_REDIS_REST_URL"] else "redis_disabled",
            "unified_dual_ml",
            "live_supabase_data" if env_status["SUPABASE_URL"] else "supabase_disabled"
        ]
    }

# To run this app (from the `apps/python_ml_api` directory, after activating .venv):
# uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
