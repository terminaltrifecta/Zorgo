"""
Supabase Customer Service for ML API
Handles phone number lookups and customer_id resolution for ML operations
"""

import os
from typing import Dict, List, Optional
from supabase import create_client, Client
import logging

logger = logging.getLogger(__name__)

class SupabaseCustomerService:
    """Service to handle customer lookups by phone number"""
    
    def __init__(self):
        self.supabase: Optional[Client] = None
        self._phone_to_customer_cache: Dict[str, Dict] = {}
        
        # Initialize Supabase client
        try:
            supabase_url = os.getenv("SUPABASE_URL")
            supabase_key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_KEY")
            
            if supabase_url and supabase_key:
                self.supabase = create_client(supabase_url, supabase_key)
                logger.info("✅ Supabase Customer Service initialized")
            else:
                logger.warning("⚠️ Supabase credentials not found - customer lookups disabled")
                self.supabase = None
        except Exception as e:
            logger.error(f"❌ Failed to initialize Supabase client: {e}")
            self.supabase = None

    def get_customer_by_phone(self, phone_number: str) -> Optional[Dict]:
        """
        Look up customer by phone number and return customer data
        
        Args:
            phone_number: Phone number as string (e.g., "5863501415")
            
        Returns:
            Customer data dict or None if not found
        """
        if not self.supabase:
            logger.warning("⚠️ Supabase not available for customer lookup")
            return None
        
        # Check cache first
        if phone_number in self._phone_to_customer_cache:
            return self._phone_to_customer_cache[phone_number]
        
        try:
            # Convert phone to integer for database lookup
            phone_as_int = int(phone_number)
            
            response = self.supabase.table("customers").select("*").eq("phone_number", phone_as_int).execute()
            
            if response.data and len(response.data) > 0:
                customer_data = response.data[0]
                # Cache the result
                self._phone_to_customer_cache[phone_number] = customer_data
                logger.info(f"📱 Found customer: {customer_data.get('first_name', 'Unknown')} (ID: {customer_data['customer_id']})")
                return customer_data
            else:
                logger.info(f"👤 No customer found for phone: {phone_number}")
                return None
                
        except ValueError:
            logger.error(f"❌ Invalid phone number format: {phone_number}")
            return None
        except Exception as e:
            logger.error(f"❌ Error looking up customer by phone {phone_number}: {e}")
            return None

    def get_customer_id_by_phone(self, phone_number: str) -> Optional[int]:
        """
        Get customer_id by phone number
        
        Args:
            phone_number: Phone number as string
            
        Returns:
            customer_id as integer or None if not found
        """
        customer = self.get_customer_by_phone(phone_number)
        return customer["customer_id"] if customer else None

    def get_order_history_by_phone(self, phone_number: str) -> List[Dict]:
        """
        Get order history for a customer by phone number
        
        Args:
            phone_number: Phone number as string
            
        Returns:
            List of order history items
        """
        if not self.supabase:
            return []
        
        customer_id = self.get_customer_id_by_phone(phone_number)
        if not customer_id:
            logger.info(f"📱 No customer found for phone {phone_number} - no order history")
            return []
        
        try:
            # Get orders and ordered items for this customer using their numeric ID
            response = self.supabase.table("orders").select(
                "order_id, time_placed, ordered_items(item_id, quantity)"
            ).eq("customer_id", customer_id).execute()
            
            order_history = []
            for order in response.data:
                for item in order.get("ordered_items", []):
                    order_history.append({
                        "item_id": item["item_id"],
                        "quantity": item["quantity"],
                        "time_placed": order["time_placed"]
                    })
            
            logger.info(f"📊 Found {len(order_history)} ordered items for customer ID {customer_id} (phone: {phone_number})")
            return order_history
            
        except Exception as e:
            logger.error(f"❌ Error fetching order history for customer ID {customer_id}: {e}")
            return []

    def create_customer_from_phone(self, phone_number: str, first_name: str = "Customer", last_name: str = "") -> Optional[Dict]:
        """
        Create a new customer from phone number
        
        Args:
            phone_number: Phone number as string
            first_name: First name (optional)
            last_name: Last name (optional)
            
        Returns:
            New customer data or None if failed
        """
        if not self.supabase:
            return None
        
        try:
            phone_as_int = int(phone_number)
            
            result = self.supabase.table("customers").insert({
                "phone_number": phone_as_int,
                "first_name": first_name,
                "last_name": last_name,
                "email": "",
                "points": 0
            }).execute()
            
            if result.data and len(result.data) > 0:
                customer_data = result.data[0]
                # Cache the new customer
                self._phone_to_customer_cache[phone_number] = customer_data
                logger.info(f"✅ Created new customer: {first_name} (ID: {customer_data['customer_id']}) for phone: {phone_number}")
                return customer_data
            else:
                logger.error(f"❌ Failed to create customer for phone: {phone_number}")
                return None
                
        except ValueError:
            logger.error(f"❌ Invalid phone number format: {phone_number}")
            return None
        except Exception as e:
            logger.error(f"❌ Error creating customer for phone {phone_number}: {e}")
            return None

    def clear_cache(self):
        """Clear the phone number cache"""
        self._phone_to_customer_cache.clear()
        logger.info("🗑️ Cleared customer phone number cache")

# Global instance for easy access
supabase_customer_service = SupabaseCustomerService() 