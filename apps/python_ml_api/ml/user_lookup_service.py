"""
User Lookup Service for Zorgo ML System
Handles phone number normalization and user identification
Integrates with staging.customers table for existing users
"""

import re
import logging
from typing import Optional, Dict, List
from datetime import datetime
import asyncpg
from ml.vector_database_adapter import vector_db

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class UserLookupService:
    """Service for phone number to user ID mapping and normalization"""
    
    def __init__(self):
        self.db_adapter = vector_db
        logger.info("✅ User lookup service initialized")
    
    # ==========================================
    # PHONE NUMBER NORMALIZATION
    # ==========================================
    
    def normalize_phone_number(self, phone_number: str) -> str:
        """Normalize phone number to consistent format"""
        # Remove all non-digit characters
        digits_only = re.sub(r'\D', '', phone_number)
        
        # Handle different formats
        if len(digits_only) == 10:
            # US format without country code – keep as is (no leading 1)
            normalized = digits_only
        elif len(digits_only) == 11 and digits_only.startswith('1'):
            # US format with leading 1 – strip the leading 1 to store consistent 10-digit numbers
            normalized = digits_only[1:]
        elif len(digits_only) > 11:
            # International format - keep as is
            normalized = digits_only
        else:
            # Invalid format - keep as is but log warning
            logger.warning(f"Unusual phone number format: {phone_number}")
            normalized = digits_only
        
        logger.debug(f"Normalized {phone_number} → {normalized}")
        return normalized
    
    def normalize_phone_to_user_id(self, phone_number: str) -> str:
        """Convert phone number to consistent user_id format"""
        normalized = self.normalize_phone_number(phone_number)
        user_id = f"phone_{normalized}"
        
        logger.debug(f"Phone to user_id: {phone_number} → {user_id}")
        return user_id
    
    def extract_phone_from_user_id(self, user_id: str) -> Optional[str]:
        """Extract phone number from user_id"""
        if user_id.startswith('phone_'):
            return user_id[6:]  # Remove 'phone_' prefix
        return None
    
    # ==========================================
    # USER LOOKUP & CREATION
    # ==========================================
    
    async def lookup_user_by_phone(self, phone_number: str) -> Optional[Dict]:
        """Look up user by phone number in staging.customers"""
        try:
            normalized_phone = self.normalize_phone_number(phone_number)
            user_id = self.normalize_phone_to_user_id(phone_number)
            
            # Try direct Postgres first (fastest for staging)
            if not self.db_adapter.pg_connection:
                await self.db_adapter.connect()

            customer_row = None
            # 1️⃣ Direct Postgres path ----------------------------------
            if self.db_adapter.pg_connection:
                try:
                    customer_query = f"""
                        SELECT 
                            customer_id,
                            phone_number,
                            first_name,
                            last_name,
                            email,
                            created_at
                        FROM {self.db_adapter.schema}.customers
                        WHERE phone_number = $1
                    """
                    customer_row = await self.db_adapter.pg_connection.fetchrow(
                        customer_query, int(normalized_phone)
                    )
                except Exception as pg_err:
                    logger.warning("Postgres lookup failed, will try Supabase REST: %s", pg_err)

            # 2️⃣ Supabase REST fallback -------------------------------
            if customer_row is None:
                try:
                    supa = self.db_adapter.supabase
                    resp = supa.table("customers").select("* ") \
                        .eq("phone_number", normalized_phone) \
                        .limit(1).execute()
                    if resp.data:
                        customer_row = resp.data[0]
                except Exception as rest_err:
                    logger.error("Supabase REST lookup failed: %s", rest_err)

            if customer_row:
                # Customer exists - check if they have a vector
                vector_data = await self.db_adapter.get_user_taste_vector(user_id)
                
                result = {
                    'user_id': user_id,
                    'phone_number': phone_number,
                    'customer_id': customer_row['customer_id'],
                    'first_name': customer_row['first_name'],
                    'last_name': customer_row['last_name'],
                    'email': customer_row['email'],
                    'member_since': customer_row['created_at'].isoformat() if customer_row['created_at'] else None,
                    'has_taste_vector': vector_data is not None,
                    'vector_confidence': vector_data['metadata']['confidence_score'] if vector_data else 0.0
                }
                
                logger.info(f"📞 Found existing customer: {user_id} (ID: {customer_row['customer_id']})")
                return result
            
            if customer_row is None:
                logger.info("📞 No customer found for phone: %s", phone_number)
                return None
            
        except Exception as e:
            logger.error(f"Error looking up user by phone: {e}")
            return None
    
    async def create_user_from_phone(self, phone_number: str, 
                                   additional_info: Dict = None) -> Dict:
        """Create new user from phone number"""
        try:
            normalized_phone = self.normalize_phone_number(phone_number)
            user_id = self.normalize_phone_to_user_id(phone_number)
            
            if not self.db_adapter.pg_connection:
                await self.db_adapter.connect()
            
            # Create customer record if additional info provided
            customer_id = None
            if additional_info:
                customer_query = f"""
                    INSERT INTO {self.db_adapter.schema}.customers 
                    (phone_number, first_name, last_name, email, created_at)
                    VALUES ($1, $2, $3, $4, NOW())
                    RETURNING customer_id
                """
                
                customer_id = await self.db_adapter.pg_connection.fetchval(
                    customer_query,
                    int(normalized_phone),
                    additional_info.get('first_name'),
                    additional_info.get('last_name'),
                    additional_info.get('email')
                )
            
            # Create default taste vector (neutral 64-dimensional vector)
            import numpy as np
            default_vector = np.zeros(64, dtype=np.float32)
            
            vector_saved = await self.db_adapter.save_user_taste_vector(
                user_id, default_vector, confidence_score=0.0
            )
            
            result = {
                'user_id': user_id,
                'phone_number': phone_number,
                'customer_id': customer_id,
                'is_new_user': True,
                'has_taste_vector': vector_saved,
                'vector_confidence': 0.0,
                'created_at': datetime.now().isoformat()
            }
            
            logger.info(f"📞 Created new user: {user_id} (customer_id: {customer_id})")
            return result
            
        except Exception as e:
            logger.error(f"Error creating user from phone: {e}")
            return {
                'user_id': self.normalize_phone_to_user_id(phone_number),
                'phone_number': phone_number,
                'error': str(e),
                'is_new_user': True,
                'has_taste_vector': False
            }
    
    async def get_or_create_user(self, phone_number: str, 
                               additional_info: Dict = None) -> Dict:
        """Get existing user or create new one"""
        try:
            # Try to find existing user
            existing_user = await self.lookup_user_by_phone(phone_number)
            
            if existing_user:
                return existing_user
            
            # Create new user
            return await self.create_user_from_phone(phone_number, additional_info)
            
        except Exception as e:
            logger.error(f"Error in get_or_create_user: {e}")
            return {
                'user_id': self.normalize_phone_to_user_id(phone_number),
                'phone_number': phone_number,
                'error': str(e)
            }
    
    # ==========================================
    # BATCH OPERATIONS
    # ==========================================
    
    async def lookup_multiple_users(self, phone_numbers: List[str]) -> List[Dict]:
        """Look up multiple users by phone numbers"""
        results = []
        
        for phone_number in phone_numbers:
            user_data = await self.lookup_user_by_phone(phone_number)
            if user_data:
                results.append(user_data)
        
        logger.info(f"📞 Batch lookup: {len(results)}/{len(phone_numbers)} users found")
        return results
    
    async def get_user_order_history(self, user_id: str, limit: int = 10) -> List[Dict]:
        """Get user's order history for taste vector learning"""
        try:
            phone_number = self.extract_phone_from_user_id(user_id)
            if not phone_number:
                return []
            
            if not self.db_adapter.pg_connection:
                await self.db_adapter.connect()
            
            # Get orders from staging.orders and staging.order_items
            orders_query = f"""
                SELECT DISTINCT
                    oi.item_id,
                    oi.quantity,
                    o.created_at,
                    i.name as item_name,
                    i.category
                FROM {self.db_adapter.schema}.orders o
                JOIN {self.db_adapter.schema}.order_items oi ON o.order_id = oi.order_id
                JOIN {self.db_adapter.schema}.items i ON oi.item_id = i.item_id
                JOIN {self.db_adapter.schema}.customers c ON o.customer_id = c.customer_id
                WHERE c.phone_number = $1
                ORDER BY o.created_at DESC
                LIMIT $2
            """
            
            rows = await self.db_adapter.pg_connection.fetch(
                orders_query, int(phone_number), limit
            )
            
            order_history = []
            for row in rows:
                order_history.append({
                    'item_id': row['item_id'],
                    'item_name': row['item_name'],
                    'category': row['category'],
                    'quantity': row['quantity'],
                    'ordered_at': row['created_at'].isoformat() if row['created_at'] else None
                })
            
            logger.info(f"📞 Retrieved {len(order_history)} order items for {user_id}")
            return order_history
            
        except Exception as e:
            logger.error(f"Error getting order history: {e}")
            return []
    
    # ==========================================
    # PHONE NUMBER VALIDATION
    # ==========================================
    
    def validate_phone_number(self, phone_number: str) -> Dict[str, any]:
        """Validate phone number format and provide feedback"""
        try:
            original = phone_number
            normalized = self.normalize_phone_number(phone_number)
            
            validation = {
                'is_valid': True,
                'original': original,
                'normalized': normalized,
                'user_id': self.normalize_phone_to_user_id(phone_number),
                'warnings': []
            }
            
            # Check length
            if len(normalized) < 10:
                validation['is_valid'] = False
                validation['warnings'].append('Phone number too short')
            elif len(normalized) > 15:
                validation['warnings'].append('Unusually long phone number')
            
            # Check for US format
            if len(normalized) == 11 and normalized.startswith('1'):
                validation['format'] = 'US'
            elif len(normalized) == 10:
                validation['format'] = 'US (no country code)'
            else:
                validation['format'] = 'International'
            
            return validation
            
        except Exception as e:
            return {
                'is_valid': False,
                'original': phone_number,
                'error': str(e)
            }
    
    # ==========================================
    # INTEGRATION HELPERS
    # ==========================================
    
    async def sync_user_with_customer(self, user_id: str) -> bool:
        """Sync user vector with customer table data"""
        try:
            phone_number = self.extract_phone_from_user_id(user_id)
            if not phone_number:
                return False
            
            # Get order history and create interactions
            order_history = await self.get_user_order_history(user_id, limit=50)
            
            # Record orders as interactions for vector learning
            for order in order_history:
                await self.db_adapter.record_interaction(
                    user_id=user_id,
                    item_id=order['item_id'],
                    interaction_type='order',
                    quantity=order['quantity'],
                    context='historical'
                )
            
            logger.info(f"📞 Synced {len(order_history)} historical orders for {user_id}")
            return True
            
        except Exception as e:
            logger.error(f"Error syncing user with customer: {e}")
            return False

# Global user lookup service instance
user_lookup = UserLookupService() 