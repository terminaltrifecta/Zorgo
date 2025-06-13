# apps/python_ml_api/app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np

# --- Import routers ---
from .routers import recommendation_routers
from .routers import customer_router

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
    print("FastAPI application starting. Loading ML components...")
    
    # Try to load existing ML components
    load_ml_components_into_cache()
    
    # If no item vectors exist, create some mock data for testing
    if not ML_DATA_CACHE.get("item_vectors"):
        print("No item vectors found. Creating mock data for testing...")
        # Create mock item vectors for testing (using your actual item IDs from the database)
        mock_item_vectors = {}
        # These are some of the item IDs from your seed data
        item_ids = [1, 2, 324, 290, 281, 282, 284, 285, 287, 288, 289, 286, 291, 292, 293, 294]
        
        for item_id in item_ids:
            # Create random vectors for testing
            mock_item_vectors[item_id] = np.random.rand(100).astype(np.float32)
        
        ML_DATA_CACHE["item_vectors"] = mock_item_vectors
        print(f"Created mock vectors for {len(mock_item_vectors)} items")
    
    # Initialize empty user profiles if none exist
    if not ML_DATA_CACHE.get("user_profile_vectors"):
        ML_DATA_CACHE["user_profile_vectors"] = {}
        print("Initialized empty user profiles cache")
    
    print("ML API startup complete!")

# --- Root Endpoint ---
@app.get("/", tags=["Root"])
async def read_root():
    """
    Root endpoint for the API.
    """
    return {"message": "Welcome to the ZORGO Recommendation ML API!"}

# --- Include Routers ---
app.include_router(recommendation_routers.router, prefix="/api/v1/recommendations", tags=["Recommendations"])
app.include_router(customer_router.router, prefix="/api/v1/customers", tags=["Customers"])

# Health check endpoint
@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "message": "ML API is running"}

# To run this app (from the `apps/python_ml_api` directory, after activating .venv):
# uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
