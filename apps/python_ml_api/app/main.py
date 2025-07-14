# apps/python_ml_api/app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# --- Placeholder for importing your routers ---
# from .routers import recommendations_router, user_interactions_router # Example

# --- Placeholder for ML model loading logic ---
# from ..ml import model_loader # Example: from ml_service.ml import model_loader

app = FastAPI(
    title="ZORGO Recommendation ML API",
    description="API for serving food recommendations based on ML models.",
    version="0.1.0",
)

# --- CORS Configuration ---

origins = [
    "http://localhost:3000",  # Default Next.js development port for zorgo_site
    # "https://your-deployed-zorgo-site.com", # Example production URL
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # Allows specific origins
    allow_credentials=True, # Allows cookies to be included in requests
    allow_methods=["*"],    # Allows all methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],    # Allows all headers
)

# --- Placeholder for ML Model Loading on Startup ---
# @app.on_event("startup")
# async def startup_event():
#     """
#     Load ML models or other resources when the application starts.
#     """
#     # model_loader.load_all_models() # Example
#     print("FastAPI application started. ML models loaded (placeholder).")

# --- Root Endpoint ---
@app.get("/", tags=["Root"])
async def read_root():
    """
    Root endpoint for the API.
    """
    return {"message": "Welcome to the ZORGO Recommendation ML API!"}

# --- Include Your Routers ---
# Make sure to define your routers in separate files (e.g., in an 'app/routers/' directory)
# and include them here.
# Example:
# app.include_router(recommendations_router.router, prefix="/api/v1")
# app.include_router(user_interactions_router.router, prefix="/api/v1")

# If you have simple endpoints you want to define directly here for now:
# @app.get("/api/v1/ping", tags=["Health Check"])
# async def ping():
#     return {"message": "pong"}

# To run this app (from the `apps/python_ml_api` directory, after activating .venv):
# uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
