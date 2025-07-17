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
        else:
            # Invalid format - just use the digits
            normalized = digits_only
        
        logger.debug(f"Normalized {phone_number} → {normalized}")
        return normalized
    
    def normalize_phone_to_user_id(self, phone_number: str) -> str:
        """Convert phone number to a consistent user ID format"""
        normalized = self.normalize_phone_number(phone_number)
        return f"phone_{normalized}"
    
    # ==========================================
    # USER LOOKUP & CREATION
    # ==========================================
    
    async def get_or_create_user(self, phone_number: str, 
                               additional_info: Dict = None) -> Dict:
        """
        Main entry point. Finds a user by phone, creating them if they don't exist.
        The primary identifier is the customer_id from the customers table.
        """
        try:
            normalized_phone = self.normalize_phone_number(phone_number)
            user_id = self.normalize_phone_to_user_id(phone_number)
            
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
                        email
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
                vector_data = await self.db_adapter.get_user_taste_vector(customer_row['customer_id'])
                
                result = {
                    'user_id': user_id,
                    'phone_number': phone_number,
                    'customer_id': customer_row['customer_id'],
                    'first_name': customer_row['first_name'],
                    'last_name': customer_row['last_name'],
                    'email': customer_row['email'],
                    'member_since': customer_row.get('created_at').isoformat() if customer_row.get('created_at') else None,
                    'has_taste_vector': vector_data is not None,
                    'vector_confidence': vector_data['metadata']['confidence_score'] if vector_data else 0.0
                }
                
                logger.info(f"📞 Found existing customer: {user_id} (ID: {customer_row['customer_id']})")
                return result
            
            # Customer not found - create a new one
            logger.info("📞 No customer found for phone: %s, creating new customer", phone_number)
            customer_id = await self.find_or_create_customer(phone_number, additional_info)
            
            if customer_id:
                result = {
                    'user_id': user_id,
                    'phone_number': phone_number,
                    'customer_id': customer_id,
                    'first_name': additional_info.get('first_name') if additional_info else None,
                    'last_name': additional_info.get('last_name') if additional_info else None,
                    'email': additional_info.get('email') if additional_info else None,
                    'member_since': datetime.now().isoformat(),
                    'has_taste_vector': False,
                    'vector_confidence': 0.0
                }
                logger.info(f"✅ Created new customer: {user_id} (ID: {customer_id})")
                return result
            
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
                await self.db_adapter.pg_connection.execute(
                    insert_query, customer_id, default_vector, 0.0, 0
                )
                logger.info(f"✅ Created default taste vector for customer_id: {customer_id}")
                has_taste_vector = True
                vector_confidence = 0.0
            else:
                has_taste_vector = True
                vector_confidence = vector_data.get('metadata', {}).get('confidence_score', 0.0)

            # 4. Fetch full customer details for the response
            customer_details = await self.get_customer_details(customer_id)

            return {
                'customer_id': customer_id,
                'phone_number': phone_number,
                'has_taste_vector': has_taste_vector,
                'vector_confidence': vector_confidence,
                **customer_details
            }
            
        except Exception as e:
            logger.error(f"❌ Critical error in get_or_create_user for phone {phone_number}: {e}", exc_info=True)
            raise e

    async def find_or_create_customer(self, phone_number: str, 
                                   additional_info: Dict = None) -> Optional[int]:
        """
        Finds a customer by normalized phone number. If not found, creates one.
        Returns the customer_id.
        """
        normalized_phone = self.normalize_phone_number(phone_number)
        
        # Try to find existing customer
        find_query = f"SELECT customer_id FROM {self.db_adapter.schema}.customers WHERE phone_number = $1"
        customer_id = await self.db_adapter.pg_connection.fetchval(find_query, int(normalized_phone))
        
        if customer_id:
            logger.info(f"📱 Found existing customer ID {customer_id} for phone {phone_number}")
            return customer_id
            
        # If not found, create a new customer with default names
        logger.info(f"👤 No customer found for phone {phone_number}. Creating new entry.")
        first_name = additional_info.get('first_name') if additional_info else 'Guest'
        last_name = additional_info.get('last_name') if additional_info else 'User'
        
        insert_query = f"""
            INSERT INTO {self.db_adapter.schema}.customers (phone_number, first_name, last_name)
            VALUES ($1, $2, $3)
            RETURNING customer_id
        """
        try:
            new_customer_id = await self.db_adapter.pg_connection.fetchval(
                insert_query, int(normalized_phone), first_name, last_name
            )
            logger.info(f"✅ Created new customer with ID: {new_customer_id} for phone {phone_number}")
            return new_customer_id
        except asyncpg.exceptions.UniqueViolationError:
            logger.warning(f"Race condition: Customer with phone {phone_number} was created by another process. Refetching.")
            return await self.db_adapter.pg_connection.fetchval(find_query, int(normalized_phone))
        except Exception as e:
            logger.error(f"Failed to insert new customer for phone {phone_number}: {e}", exc_info=True)
            return None

    async def get_customer_details(self, customer_id: int) -> Dict:
        """Fetches customer details from the customers table."""
        query = f"""
            SELECT first_name, last_name, email, created_at
            FROM {self.db_adapter.schema}.customers
            WHERE customer_id = $1
        """
        row = await self.db_adapter.pg_connection.fetchrow(query, customer_id)
        if row:
            return {
                'first_name': row.get('first_name'),
                'last_name': row.get('last_name'),
                'email': row.get('email'),
                'member_since': row.get('created_at').isoformat() if row.get('created_at') else None
            }
        return {}

# Global user lookup service instance
user_lookup = UserLookupService() 