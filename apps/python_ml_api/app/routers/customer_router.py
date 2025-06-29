from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from supabase import create_client, Client
import os
from dotenv import load_dotenv
from typing import Optional

# Load environment variables from .env file
load_dotenv()

router = APIRouter()

# Supabase configuration with service role key
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://dhnpoxorllfdobwftkyb.supabase.co")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SECRET_KEY", "")

if not SUPABASE_SERVICE_KEY:
    print("ERROR: SUPABASE_SECRET_KEY not found in environment variables")
    print("Please add SUPABASE_SECRET_KEY to your .env file")
    # Use a dummy key to prevent startup crash - will fail gracefully in endpoints
    SUPABASE_SERVICE_KEY = "dummy_key_for_startup"

# Create Supabase client with service role for secure operations
try:
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    print("Supabase client created successfully")
except Exception as e:
    print(f"Warning: Could not create Supabase client: {e}")
    supabase = None

class CustomerCreate(BaseModel):
    phone_number: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None

class CustomerResponse(BaseModel):
    customer_id: int
    phone_number: int
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    points: Optional[int] = 0

@router.post("/", response_model=CustomerResponse)
async def create_customer(customer: CustomerCreate):
    """
    Create a new customer using secure service role access.
    """
    if supabase is None:
        raise HTTPException(status_code=503, detail="Database connection not available. Please check SUPABASE_SECRET_KEY configuration.")
    
    try:
        # Convert phone number to integer
        phone_as_int = int(customer.phone_number)
        
        # Check if customer already exists
        existing = supabase.table("customers").select("*").eq("phone_number", phone_as_int).execute()
        
        if existing.data:
            # Return existing customer - handle None points
            customer_data = existing.data[0]
            if customer_data.get('points') is None:
                customer_data['points'] = 0
            return CustomerResponse(**customer_data)
        
        # Create new customer
        result = supabase.table("customers").insert({
            "phone_number": phone_as_int,
            "first_name": customer.first_name or "Customer",
            "last_name": customer.last_name or "",
            "email": None,
            "points": 0
        }).execute()
        
        if not result.data:
            raise HTTPException(status_code=500, detail="Failed to create customer")
        
        # Handle None points in response
        customer_data = result.data[0]
        if customer_data.get('points') is None:
            customer_data['points'] = 0
        return CustomerResponse(**customer_data)
        
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=f"Invalid phone number format: {str(ve)}")
    except Exception as e:
        print(f"Error creating customer: {e}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.get("/{phone_number}", response_model=CustomerResponse)
async def get_customer_by_phone(phone_number: str):
    """
    Get customer by phone number.
    """
    if supabase is None:
        raise HTTPException(status_code=503, detail="Database connection not available. Please check SUPABASE_SECRET_KEY configuration.")
    
    try:
        phone_as_int = int(phone_number)
        
        result = supabase.table("customers").select("*").eq("phone_number", phone_as_int).execute()
        
        if not result.data:
            raise HTTPException(status_code=404, detail="Customer not found")
        
        # Handle None points in response
        customer_data = result.data[0]
        if customer_data.get('points') is None:
            customer_data['points'] = 0
        return CustomerResponse(**customer_data)
        
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid phone number format")
    except Exception as e:
        print(f"Error getting customer: {e}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}") 