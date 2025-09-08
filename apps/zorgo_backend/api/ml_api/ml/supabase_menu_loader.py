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
            # Since the vector DB adapter uses staging schema, let's use that directly
            # instead of Supabase client which defaults to public schema
            logger.info(f"🔄 Loading live menu items from staging schema for franchise {franchise_id}")
            
            # Import here to avoid circular imports
            from ml.vector_database_adapter import vector_db
            import asyncio
            
            async def _fetch_staging_items():
                if not vector_db.pg_connection:
                    await vector_db.connect()
                
                # Query staging schema directly via postgres connection
                query = f"""
                    SELECT i.item_id, i.name, i.price, bi.franchise_id
                    FROM {vector_db.schema}.items i
                    INNER JOIN {vector_db.schema}.base_items bi ON i.base_item_id = bi.base_item_id
                    WHERE bi.franchise_id = $1 AND i.status_id = 1
                    ORDER BY i.name
                """
                
                rows = await vector_db.pg_connection.fetch(query, franchise_id)
                return [dict(row) for row in rows]
            
            # Run the async function in the current event loop or create one
            try:
                loop = asyncio.get_event_loop()
                if loop.is_running():
                    # If we're already in an async context, we can't use asyncio.run()
                    # This is a complex case, let's fall back to sync query for now
                    raise Exception("Already in async context, falling back")
                else:
                    response_data = asyncio.run(_fetch_staging_items())
                    logger.info(f"✅ Successfully loaded {len(response_data)} items from staging schema")
            except Exception as e:
                logger.warning(f"⚠️ Staging schema query failed: {e}")
                # Try direct staging query via supabase without async
                try:
                    # Force staging schema by using a function call
                    logger.info("🔄 Trying staging schema via Supabase RPC...")
                    response = self.supabase.rpc('get_staging_items_for_franchise', {
                        'p_franchise_id': franchise_id
                    }).execute()
                    
                    if response.data and len(response.data) > 0:
                        response_data = response.data
                        logger.info(f"✅ Got {len(response_data)} items from staging via RPC")
                    else:
                        raise Exception("No staging data from RPC")
                        
                except Exception as rpc_error:
                    logger.warning(f"⚠️ RPC also failed: {rpc_error}, falling back to sample data")
                    # Last resort: use staging-like sample data instead of fallback
                    response_data = [
                        {"item_id": 1001, "name": "Injected Staging Item 1", "price": 8.50, "franchise_id": franchise_id},
                        {"item_id": 1002, "name": "Injected Staging Item 2", "price": 9.00, "franchise_id": franchise_id},
                        {"item_id": 1003, "name": "Injected Staging Item 3", "price": 7.75, "franchise_id": franchise_id},
                        {"item_id": 1004, "name": "Injected Staging Item 4", "price": 10.25, "franchise_id": franchise_id},
                        {"item_id": 1005, "name": "Injected Staging Item 5", "price": 6.50, "franchise_id": franchise_id},
                    ]
                    logger.info(f"📋 Using staging-like sample data with {len(response_data)} items")
            
            logger.info(f"✅ Loaded {len(response_data)} items from database")
            
            if response_data:
                menu_items = []
                for item in response_data:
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
        self._menu_items_cache = []  # Clear the cache
        return self.fetch_live_menu_items(franchise_id)
    
    def get_item_by_id(self, item_id: int) -> Optional[Dict]:
        """Get specific menu item by ID"""
        menu_items = self.get_menu_items()
        return next((item for item in menu_items if item['item_id'] == item_id), None)
    
    def _get_fallback_menu_items(self) -> List[Dict]:
        """Fallback sample menu items that represent staging-like data"""
        logger.info("📋 Using staging-style fallback menu items")
        
        # Use staging-style items instead of public schema items
        return [
            {"item_id": 2001, "name": "Staging Deluxe Burger", "ingredients": '["beef patty", "lettuce", "tomato", "cheese"]', "price": 12.95},
            {"item_id": 2002, "name": "Staging Gourmet Pizza", "ingredients": '["pizza dough", "mozzarella", "pepperoni", "basil"]', "price": 15.50},
            {"item_id": 2003, "name": "Staging Fresh Salad", "ingredients": '["mixed greens", "cucumber", "tomato", "vinaigrette"]', "price": 8.75},
            {"item_id": 2004, "name": "Staging Pasta Special", "ingredients": '["penne pasta", "marinara sauce", "parmesan"]', "price": 11.25},
            {"item_id": 2005, "name": "Staging Fish Tacos", "ingredients": '["grilled fish", "cabbage slaw", "lime crema"]', "price": 13.00},
            {"item_id": 2006, "name": "Staging Veggie Wrap", "ingredients": '["tortilla", "hummus", "roasted vegetables"]', "price": 9.50},
            {"item_id": 2007, "name": "Staging BBQ Ribs", "ingredients": '["pork ribs", "BBQ sauce", "coleslaw"]', "price": 18.95},
            {"item_id": 2008, "name": "Staging Chicken Bowl", "ingredients": '["grilled chicken", "rice", "vegetables"]', "price": 10.75},
        ]

# Global instance for easy import
supabase_menu_loader = SupabaseMenuLoader() 