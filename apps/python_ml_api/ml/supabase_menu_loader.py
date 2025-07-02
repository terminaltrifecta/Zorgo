"""
Supabase Menu Loader for Zorgo ML API
Loads live menu items directly from Supabase database instead of using sample data
"""

import os
from typing import Dict, List, Optional
from supabase import create_client, Client
import logging

logger = logging.getLogger(__name__)

class SupabaseMenuLoader:
    """Loads real menu items from Supabase database"""
    
    def __init__(self):
        self.supabase: Optional[Client] = None
        self._menu_items_cache: List[Dict] = []
        self._cache_valid = False
        
        # Initialize Supabase client
        try:
            supabase_url = os.getenv("SUPABASE_URL")
            supabase_key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_KEY")
            
            if supabase_url and supabase_key:
                self.supabase = create_client(supabase_url, supabase_key)
                logger.info("✅ Connected to Supabase for live menu data")
            else:
                logger.warning("⚠️  Supabase credentials not found - falling back to sample data")
        except Exception as e:
            logger.error(f"❌ Could not connect to Supabase: {e}")
    
    def fetch_live_menu_items(self, franchise_id: int = 1) -> List[Dict]:
        """Fetch live menu items from Supabase database"""
        
        if not self.supabase:
            logger.warning("📝 No Supabase connection - using fallback sample data")
            return self._get_fallback_menu_items()
        
        try:
            # Fetch active menu items from database
            response = self.supabase.table("items").select(
                "item_id, name, ingredients, price, category_id, franchise_id"
            ).eq("franchise_id", franchise_id).eq("status_id", 1).execute()
            
            if response.data:
                menu_items = []
                for item in response.data:
                    # Transform to expected format
                    menu_item = {
                        "item_id": item["item_id"],
                        "name": item["name"],
                        "ingredients": item["ingredients"],  # Already in JSON format from DB
                        "price": item.get("price", 0.0),
                        "category_id": item.get("category_id", 1),
                        "franchise_id": item.get("franchise_id", franchise_id)
                    }
                    menu_items.append(menu_item)
                
                logger.info(f"🍽️  Loaded {len(menu_items)} live menu items from Supabase")
                self._menu_items_cache = menu_items
                self._cache_valid = True
                return menu_items
            else:
                logger.warning("⚠️  No menu items found in database - using fallback")
                return self._get_fallback_menu_items()
                
        except Exception as e:
            logger.error(f"❌ Error fetching menu items from Supabase: {e}")
            return self._get_fallback_menu_items()
    
    def get_menu_items(self, franchise_id: int = 1, use_cache: bool = True) -> List[Dict]:
        """Get menu items (cached or fresh from database)"""
        
        # Return cached data if available and requested
        if use_cache and self._cache_valid and self._menu_items_cache:
            logger.debug(f"📋 Using cached menu items ({len(self._menu_items_cache)} items)")
            return self._menu_items_cache
        
        # Fetch fresh data
        return self.fetch_live_menu_items(franchise_id)
    
    def refresh_menu_cache(self, franchise_id: int = 1) -> List[Dict]:
        """Force refresh menu items cache"""
        logger.info("🔄 Refreshing menu items cache...")
        self._cache_valid = False
        return self.fetch_live_menu_items(franchise_id)
    
    def get_item_by_id(self, item_id: int) -> Optional[Dict]:
        """Get specific menu item by ID"""
        menu_items = self.get_menu_items()
        return next((item for item in menu_items if item['item_id'] == item_id), None)
    
    def _get_fallback_menu_items(self) -> List[Dict]:
        """Fallback sample menu items if Supabase is unavailable"""
        logger.info("📋 Using fallback sample menu items")
        
        # These are the same items from your actual database
        return [
            {"item_id": 1, "name": "Carne Asada Taco", "ingredients": '["Carne Asada"]', "price": 3.0},
            {"item_id": 2, "name": "Chicken Taco", "ingredients": '["Chicken"]', "price": 3.0},
            {"item_id": 285, "name": "California Burrito", "ingredients": '["Rice", "beans", "cheese", "chicken", "grilled onions", "tomatoes", "cilantro"]', "price": 11.0},
            {"item_id": 290, "name": "California Quesadilla", "ingredients": '["Chicken", "lettuce", "cheese", "ranch", "bacon", "avocado", "mixed cheese"]', "price": 12.0},
            {"item_id": 281, "name": "Breakfast Burrito #2", "ingredients": '["Bacon", "egg", "cheddar", "hash browns", "tortilla"]', "price": 7.0},
            {"item_id": 284, "name": "Huevos Rancheros", "ingredients": '["Three eggs", "grilled onions", "tomatoes", "cilantro", "tortillas"]', "price": 7.0},
            {"item_id": 291, "name": "Chicken Quesadilla", "ingredients": '["Chicken", "cheese", "grilled onions", "peppers"]', "price": 11.0},
            {"item_id": 292, "name": "BBQ Chicken Quesadilla", "ingredients": '["Chicken", "cheese", "grilled onions", "peppers", "BBQ sauce"]', "price": 11.0},
            {"item_id": 294, "name": "Shrimp Quesadilla", "ingredients": '["Shrimp", "cheese", "grilled onions", "peppers"]', "price": 13.0},
            {"item_id": 295, "name": "Grilled Chicken Bowl", "ingredients": '["Rice", "black beans", "grilled onions", "peppers", "guacamole", "tortilla strips"]', "price": 12.0},
            {"item_id": 296, "name": "Grilled Vegetables Bowl", "ingredients": '["Rice", "black beans", "grilled onions", "peppers", "tomatoes", "guacamole"]', "price": 12.0},
            {"item_id": 300, "name": "Taco Salad Bowl", "ingredients": '["Rice", "lettuce", "ground beef", "pico de gallo", "cheese", "spicy ranch"]', "price": 12.0},
            {"item_id": 310, "name": "Al Pastor Taco", "ingredients": '["Al pastor"]', "price": 3.0},
            {"item_id": 311, "name": "Carnitas Taco", "ingredients": '["Carnitas"]', "price": 3.0},
            {"item_id": 313, "name": "Chorizo Taco", "ingredients": '["Chorizo"]', "price": 3.0},
            {"item_id": 324, "name": "Chicken Enchiladas", "ingredients": '["Three enchiladas, topped with salsa and lettuce, with a side of rice and beans"]', "price": 14.0}
        ]

# Global instance for easy import
supabase_menu_loader = SupabaseMenuLoader() 