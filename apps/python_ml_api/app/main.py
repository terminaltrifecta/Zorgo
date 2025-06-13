# apps/python_ml_api/app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np

# --- Import routers ---
from .routers import recommendation_routers
from .routers import customer_router
from .routers import ml_router

# --- Import ML components ---
from ml.embedding_generator import ML_DATA_CACHE, load_ml_components_into_cache

app = FastAPI(
    title="ZORGO Recommendation ML API",
    description="API for serving food recommendations based on ML models.",
    version="0.1.0",
)

# --- CORS Configuration ---

origins = [
    "http://localhost:3000",  # Default Next.js development port for zorgo_site
    "http://localhost:8081",  # Expo development server
    "http://localhost:19006", # Expo web
    "*",  # Allow all origins for development
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # Allows specific origins
    allow_credentials=True, # Allows cookies to be included in requests
    allow_methods=["*"],    # Allows all methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],    # Allows all headers
)

# --- ML Model Loading on Startup ---
@app.on_event("startup")
async def startup_event():
    """
    Load ML models or other resources when the application starts.
    """
    print("🚀 FastAPI application starting. Loading REAL ML components...")
    
    # The new recommendation service will initialize automatically
    # when imported, so we don't need to do anything special here
    
    print("✅ ML API startup complete with real ingredient-based recommendations!")

# --- Root Endpoint ---
@app.get("/", tags=["Root"])
async def read_root():
    """
    Root endpoint for the API.
    """
    return {"message": "Welcome to the ZORGO Recommendation ML API with REAL ingredient analysis!"}

# --- Include Routers ---
app.include_router(recommendation_routers.router, prefix="/api/v1/recommendations", tags=["Recommendations"])
app.include_router(customer_router.router, prefix="/api/v1/customers", tags=["Customers"])
app.include_router(ml_router.router, tags=["ML"])  # New meaningful ML endpoints

# Health check endpoint
@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "message": "ML API is running with real ingredient analysis"}

# To run this app (from the `apps/python_ml_api` directory, after activating .venv):
# uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
