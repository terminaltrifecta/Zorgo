# Simple version of the ML API for testing
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import json
import logging
import os
from datetime import datetime
from io import BytesIO

from PIL import Image

from apps.zorgo_backend.api.ml_api.app.core.supabase_client import get_supabase_client
from apps.zorgo_backend.api.ml_api.app.services.image_processing_pipeline import process_and_store_item_image


# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="ZORGO ML API - Simple Version",
    description="Simplified API for testing kiosk integration",
    version="1.0.0",
)

# CORS Configuration
origins = [
    "http://localhost:3000",
    "http://localhost:8081", 
    "http://localhost:19006",
    "http://localhost:19000",
    "http://127.0.0.1:19006",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models
class PhoneNumberRequest(BaseModel):
    phone_number: str

class PhoneContextModel(BaseModel):
    mood_score: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    health_conscious: Optional[float] = Field(0.5, ge=0.0, le=1.0)
    social_dining: Optional[float] = Field(0.0, ge=0.0, le=1.0)
    time_constraint: Optional[float] = Field(0.5, ge=0.0, le=1.0)

class TinderSwipeRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int = Field(..., description="Franchise ID")
    swipe_data: List[Dict] = Field(..., description="List of swipe interactions")

class PhoneRecommendationRequest(BaseModel):
    phone_number: str = Field(..., description="User phone number")
    franchise_id: int = Field(..., description="Franchise ID")
    context: Optional[PhoneContextModel] = None
    exclude_items: Optional[List[int]] = []
    top_k: Optional[int] = Field(10, ge=1, le=50)

# Mock data for testing
MOCK_USERS = {}
MOCK_RECOMMENDATIONS = {
    1: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110],  # Franchise 1
    2: [201, 202, 203, 204, 205, 206, 207, 208, 209, 210],  # Franchise 2
}

MOCK_MENU_ITEMS = {
    101: {"item_id": 101, "name": "Classic Burger", "description": "Beef patty with lettuce, tomato, cheese", "price": 12.99, "category": "Burgers"},
    102: {"item_id": 102, "name": "Chicken Sandwich", "description": "Grilled chicken breast with herbs", "price": 11.99, "category": "Sandwiches"},
    103: {"item_id": 103, "name": "Caesar Salad", "description": "Fresh romaine with caesar dressing", "price": 9.99, "category": "Salads"},
    104: {"item_id": 104, "name": "Fish Tacos", "description": "Fresh fish with cabbage slaw", "price": 13.99, "category": "Tacos"},
    105: {"item_id": 105, "name": "Veggie Bowl", "description": "Mixed vegetables with quinoa", "price": 10.99, "category": "Bowls"},
    106: {"item_id": 106, "name": "BBQ Ribs", "description": "Slow-cooked ribs with BBQ sauce", "price": 18.99, "category": "Mains"},
    107: {"item_id": 107, "name": "Pasta Primavera", "description": "Fresh pasta with seasonal vegetables", "price": 14.99, "category": "Pasta"},
    108: {"item_id": 108, "name": "Grilled Salmon", "description": "Atlantic salmon with lemon herb butter", "price": 19.99, "category": "Seafood"},
    109: {"item_id": 109, "name": "Margherita Pizza", "description": "Fresh mozzarella, basil, tomato sauce", "price": 15.99, "category": "Pizza"},
    110: {"item_id": 110, "name": "Chocolate Cake", "description": "Rich chocolate cake with frosting", "price": 7.99, "category": "Desserts"},
}

@app.post("/api/v1/image/process")
async def process_menu_item_image(item_id: int, file: UploadFile = File(...)):
    from fastapi.responses import JSONResponse
    import traceback
    
    try:
        raw_bytes = await file.read()
        # Close the file to ensure no metadata leaks
        await file.close()
        
        if not raw_bytes:
            raise HTTPException(status_code=400, detail="Empty image upload")

        bucket, path = process_and_store_item_image(item_id, raw_bytes)
        
        # Explicitly return a JSONResponse with only string/int values
        return JSONResponse(
            content={
                "status": "success",
                "item_id": int(item_id),
                "bucket": str(bucket),
                "path": str(path)
            },
            status_code=200
        )
    except HTTPException:
        raise
    except Exception as e:
        # log full traceback for debugging
        logger.error(f"Image processing error: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/", tags=["Root"])
async def read_root():
    return {
        "message": "ZORGO ML API - Simple Version",
        "status": "running",
        "endpoints": [
            "POST /api/v2/phone/initialize-user",
            "POST /api/v2/phone/tinder-swipe", 
            "POST /api/v2/phone/get-recommended-items",
            "GET /health"
        ]
    }

@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "message": "Simple ML API is running"}

@app.post("/api/v2/phone/initialize-user", summary="Initialize user by phone number")
async def initialize_user(req: PhoneNumberRequest):
    """Initialize a user in the system."""
    try:
        user_id = f"user_{req.phone_number}"
        
        # Store user in mock data
        MOCK_USERS[req.phone_number] = {
            "user_id": user_id,
            "phone_number": req.phone_number,
            "preferences": [],
            "swipe_count": 0
        }
        
        logger.info(f"Initialized user: {req.phone_number}")
        
        return {
            "status": "success",
            "user_id": user_id,
            "phone_number": req.phone_number,
            "recommendations_available": True,
            "message": "User initialized successfully"
        }
        
    except Exception as e:
        logger.error(f"Error initializing user: {e}")
        raise HTTPException(500, f"Error initializing user: {str(e)}")

@app.post("/api/v2/phone/tinder-swipe", summary="Process tinder swipe interactions")
async def process_tinder_swipe(req: TinderSwipeRequest):
    """Process tinder swipe interactions to update user preferences."""
    try:
        if req.phone_number not in MOCK_USERS:
            # Initialize user if not exists
            MOCK_USERS[req.phone_number] = {
                "user_id": f"user_{req.phone_number}",
                "phone_number": req.phone_number,
                "preferences": [],
                "swipe_count": 0
            }
        
        user = MOCK_USERS[req.phone_number]
        processed_swipes = 0
        
        for swipe in req.swipe_data:
            # Process each swipe
            preference = {
                "item_id": swipe['item_id'],
                "liked": swipe['liked'],
                "context": swipe.get('context', {})
            }
            user['preferences'].append(preference)
            processed_swipes += 1
        
        user['swipe_count'] += processed_swipes
        
        logger.info(f"Processed {processed_swipes} swipes for user {req.phone_number}")
        
        return {
            "status": "success",
            "user_id": user['user_id'],
            "processed_swipes": processed_swipes,
            "total_swipes": user['swipe_count'],
            "message": f"Successfully processed {processed_swipes} tinder swipe interactions"
        }
        
    except Exception as e:
        logger.error(f"Error processing tinder swipe: {e}")
        raise HTTPException(500, f"Error processing tinder swipe: {str(e)}")

@app.post("/api/v2/phone/get-recommended-items", summary="Get recommended menu items")
async def get_recommended_items(req: PhoneRecommendationRequest):
    """Get personalized menu item recommendations."""
    try:
        if req.phone_number not in MOCK_USERS:
            # Initialize user if not exists
            MOCK_USERS[req.phone_number] = {
                "user_id": f"user_{req.phone_number}",
                "phone_number": req.phone_number,
                "preferences": [],
                "swipe_count": 0
            }
        
        user = MOCK_USERS[req.phone_number]
        
        # Get mock recommendations for franchise
        item_ids = MOCK_RECOMMENDATIONS.get(req.franchise_id, [101, 102, 103, 104, 105])
        
        # If user has preferences, modify recommendations slightly
        if user['preferences']:
            liked_items = [p['item_id'] for p in user['preferences'] if p['liked']]
            if liked_items:
                # Add some of the liked items back to recommendations
                item_ids = liked_items[:3] + item_ids[:7]
        
        # Limit to requested count and exclude items
        item_ids = [item_id for item_id in item_ids if item_id not in req.exclude_items]
        item_ids = item_ids[:req.top_k]
        
        # Build recommended items with details
        recommended_items = []
        for item_id in item_ids:
            if item_id in MOCK_MENU_ITEMS:
                item = MOCK_MENU_ITEMS[item_id].copy()
                item["recommendation_score"] = 0.95
                item["is_available"] = True
                item["image_url"] = f"https://example.com/images/{item_id}.jpg"
                item["nutritional_info"] = {"calories": 350, "protein": "20g"}
                recommended_items.append(item)
        
        return {
            "status": "success",
            "phone_number": req.phone_number,
            "user_id": user['user_id'],
            "franchise_id": req.franchise_id,
            "recommended_items": recommended_items,
            "total_recommendations": len(recommended_items),
            "source": "mock_ml",
            "user_swipe_count": user['swipe_count']
        }
        
    except Exception as e:
        logger.error(f"Error getting recommended items: {e}")
        raise HTTPException(500, f"Error getting recommended items: {str(e)}")

@app.get("/debug/schema", summary="Analyze staging schema structure")
async def analyze_schema():
    """Debug endpoint to analyze the actual staging schema structure."""
    try:
        from dotenv import load_dotenv
        load_dotenv()
        
        supabase_url = os.getenv('SUPABASE_URL')
        supabase_key = os.getenv('SUPABASE_KEY')
        
        if not supabase_url or not supabase_key:
            return {"error": "Missing Supabase credentials"}
        
        # Import supabase client
        from supabase import create_client
        supabase = create_client(supabase_url, supabase_key)
        
        schema_info = {}
        critical_tables = ['customers', 'items', 'orders', 'order_items', 'user_taste_vectors', 'item_vectors']
        
        for table_name in critical_tables:
            try:
                # Try to get one record to understand structure
                response = supabase.schema('staging').from_(table_name).select('*').limit(1).execute()
                
                if response.data:
                    if len(response.data) > 0:
                        columns = list(response.data[0].keys())
                        sample = response.data[0]
                        
                        # Get count
                        count_response = supabase.schema('staging').from_(table_name).select('*', count='exact').execute()
                        row_count = count_response.count
                        
                        schema_info[table_name] = {
                            "exists": True,
                            "columns": columns,
                            "row_count": row_count,
                            "sample_record": sample
                        }
                    else:
                        # Table exists but empty
                        schema_info[table_name] = {
                            "exists": True,
                            "columns": "unknown (empty table)",
                            "row_count": 0
                        }
                else:
                    schema_info[table_name] = {
                        "exists": False,
                        "error": "No data returned"
                    }
                    
            except Exception as e:
                schema_info[table_name] = {
                    "exists": False,
                    "error": str(e)
                }
        
        return {
            "status": "success",
            "schema_analysis": schema_info,
            "supabase_url": supabase_url,
            "timestamp": str(datetime.now())
        }
        
    except Exception as e:
        logger.error(f"Schema analysis error: {e}")
        return {"error": f"Schema analysis failed: {str(e)}"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)