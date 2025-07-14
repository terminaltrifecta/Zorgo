# apps/python_ml_api/app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
from os import getenv

# --- Import routers ---
from .routers import phone_router

# --- Import ML components ---
from ml.embedding_generator import ML_DATA_CACHE, load_ml_components_into_cache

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
    print("🚀 FastAPI application starting. Loading UNIFIED Dual-ML components...")
    print("🗄️  Connecting to live Supabase database...")
    
    # Load the ML components into cache
    print("🧠 Loading ML components into cache...")
    load_ml_components_into_cache()
    print("✅ ML components loaded successfully!")
    
    # The unified recommendation system will initialize automatically
    # when imported, and will now use live Supabase menu data
    
    print("✅ Unified Dual-ML API startup complete!")
    print("🧬 Chemical ML integration ready")
    print("🍽️ Ingredient ML integration ready (LIVE Supabase data!)") 
    print("🎭 Taste personality clustering ready")
    print("⚡ Rate-limited Open Food Facts client ready")
    print("📊 Live menu data loaded from Supabase")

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
    return {
        "status": "healthy", 
        "message": "Kiosk ML API is running!",
        "features_active": [
            "phone_authentication",
            "taste_vectors_64d",
            "redis_caching", 
            "unified_dual_ml",
            "live_supabase_data"
        ]
    }

# To run this app (from the `apps/python_ml_api` directory, after activating .venv):
# uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
