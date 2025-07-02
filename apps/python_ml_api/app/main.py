# apps/python_ml_api/app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
from os import getenv

# --- Import routers ---
from .routers import recommendation_routers
from .routers import customer_router
from .routers import ml_router
from .routers import unified_ml_router  # New unified dual-ML router

# --- Import ML components ---
from ml.embedding_generator import ML_DATA_CACHE, load_ml_components_into_cache

app = FastAPI(
    title="ZORGO Unified Dual-ML Recommendation API",
    description="API for serving food recommendations using both ingredient and chemical ML with taste personality clustering. Now powered by live Supabase data!",
    version="2.1.0",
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
        "message": "Welcome to the ZORGO Unified Dual-ML Recommendation API!",
        "features": [
            "Ingredient-based ML recommendations (LIVE Supabase data)",
            "Chemical/nutritional ML recommendations", 
            "Taste personality clustering",
            "Context-aware recommendations",
            "Rate-limited Open Food Facts integration",
            "Real-time menu updates from database"
        ],
        "data_sources": [
            "Live Supabase menu items",
            "Customer order history from database",
            "Open Food Facts nutritional database",
            "Real-time user preference learning"
        ],
        "version": "2.1.0"
    }

# --- Include Routers ---

# Legacy routers (maintained for backward compatibility)
app.include_router(recommendation_routers.router, prefix="/api/v1/recommendations", tags=["Legacy Recommendations"])
app.include_router(customer_router.router, prefix="/api/v1/customers", tags=["Legacy Customers"])
app.include_router(ml_router.router, prefix="/api/v1/ml", tags=["Legacy ML"])

# New unified dual-ML router (the main attraction!)
app.include_router(unified_ml_router.router, prefix="/api/v2/unified-ml", tags=["Unified Dual-ML"])

# Phone-number convenience wrapper
from .routers import phone_router
app.include_router(phone_router.router, prefix="/api/v2/phone", tags=["Phone login"])

# Health check endpoint
@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy", 
        "message": "Unified Dual-ML API is running!",
        "features_active": [
            "ingredient_ml",
            "chemical_ml", 
            "personality_clustering",
            "rate_limited_api_client"
        ]
    }

# To run this app (from the `apps/python_ml_api` directory, after activating .venv):
# uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
