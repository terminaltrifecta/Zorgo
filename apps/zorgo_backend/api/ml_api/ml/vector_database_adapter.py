"""
Vector Database Adapter for Zorgo ML System
Connects to Supabase with pgvector for 64-dimensional food recommendations
STAGING ENVIRONMENT ONLY - optimized for development and testing
"""

import os
import asyncio
import logging
from typing import Dict, List, Optional, Tuple, Any
from datetime import datetime
import numpy as np
import asyncpg
from supabase import create_client, Client
import re
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Hard-coded fallback DB URL for environments where DATABASE_URL is not injected.
# SAFE because this is staging-only and points at Supabase session-pooler (port 6543).
FALLBACK_DB_URL = "postgres://postgres:ZorgoAnon123%21@db.dhnpoxorllfdobwftkyb.supabase.co:6543/postgres?sslmode=require"

class VectorDatabaseAdapter:
    """High-performance adapter for 64-dimensional vector operations - STAGING ONLY"""
    
    def __init__(self):
        # Supabase connection details
        self.supabase_url = os.getenv('SUPABASE_URL')
        self.supabase_key = os.getenv('SUPABASE_KEY')
        
        if not self.supabase_url or not self.supabase_key:
            raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY environment variables")
        
        # Initialize Supabase client
        self.supabase: Client = create_client(self.supabase_url, self.supabase_key)
        
        # Direct PostgreSQL connection for vector operations (faster)
        self.pg_connection = None
        
        # Build database URL for direct connection
        self.db_url = self._build_pg_url()
        
        # Vector configuration
        self.vector_dimensions = 64
        self.schema = 'staging'  # HARDCODED TO STAGING - no production support
        
        logger.info("✅ Vector database adapter initialized for STAGING environment only")
    
    def _build_pg_url(self) -> str:
        """Build PostgreSQL URL from Supabase URL"""
        # 1️⃣ Explicit override takes highest priority
        explicit = os.getenv('DATABASE_URL')
        if explicit:
            return explicit

        # 2️⃣ Build from Supabase project ref (IPv6-only direct host)
        if 'supabase.co' in self.supabase_url:
            project_id = self.supabase_url.split('https://')[-1].split('.supabase.co')[0]
            host = f"db.{project_id}.supabase.co"
            return f"postgresql://postgres:{self.supabase_key}@{host}:5432/postgres"
        
        # 3️⃣ Hard-coded staging fallback (session pooler, IPv4) so the adapter always works.
        logger.warning("DATABASE_URL env var missing – falling back to hard-coded staging URL")
        return FALLBACK_DB_URL
    
    async def connect(self, retries: int = 5, delay: float = 0.5) -> bool:
        """Establish direct PostgreSQL connection for vector operations.
        Performs a few retries so that containers that boot before the Railway/Vercel
        network is ready don't permanently end up with `pg_connection = None`.
        Returns True once connected, False after all retries failed.
        """
        if self.pg_connection:
            return True  # Already connected

        for attempt in range(1, retries + 1):
            try:
                # Disable prepared-statement cache because PgBouncer in transaction mode
                # does not support them. statement_cache_size=0 turns it off.
                self.pg_connection = await asyncpg.connect(self.db_url, statement_cache_size=0)
                logger.info("✅ Direct PostgreSQL connection established on attempt %s", attempt)
                return True
            except Exception as e:
                logger.warning("Postgres connect attempt %s/%s failed: %s", attempt, retries, e)
                await asyncio.sleep(delay)

        logger.error("Failed to connect to PostgreSQL after %s attempts – continuing without DB." , retries)
        self.pg_connection = None
        return False
    
    async def close(self):
        """Close database connections"""
        if self.pg_connection:
            await self.pg_connection.close()
            logger.info("✅ Database connections closed")
    
    # ==========================================
    # USER VECTOR OPERATIONS
    # ==========================================
    
    async def get_user_taste_vector(self, customer_id: int) -> Optional[Dict]:
        """Get user's 64-dimensional taste vector from database"""
        # customer_id is now integer primary key; no format validation needed

        try:
            if not self.pg_connection:
                await self.connect()
            
            query = f"""
                SELECT 
                    customer_id,
                    taste_vector,
                    bio_taste,
                    semantic_taste,
                    contextual_taste,
                    meta_taste
                FROM {self.schema}.user_taste_vectors
                WHERE customer_id = $1
            """
            
            row = await self.pg_connection.fetchrow(query, customer_id)
            
            if row:
                # Convert pgvector to numpy array
                taste_vector = np.array(row['taste_vector'], dtype=np.float32)
                
                result = {
                    'customer_id': customer_id,
                    'taste_vector': taste_vector,
                    'segments': {
                        'bio': np.array(row['bio_taste'] or taste_vector[0:16], dtype=np.float32),
                        'semantic': np.array(row['semantic_taste'] or taste_vector[16:32], dtype=np.float32),
                        'contextual': np.array(row['contextual_taste'] or taste_vector[32:48], dtype=np.float32),
                        'meta': np.array(row['meta_taste'] or taste_vector[48:64], dtype=np.float32)
                    },
                    'metadata': {
                        'confidence_score': float(row.get('confidence_score', 0.0)),
                        'total_interactions': int(row.get('total_interactions', 0)),
                        'taste_personality': row.get('taste_personality', 'balanced'),
                        'last_interaction_at': row.get('last_interaction_at').isoformat() if row.get('last_interaction_at') else None,
                        'created_at': row.get('created_at').isoformat() if row.get('created_at') else None,
                        'updated_at': row.get('updated_at').isoformat() if row.get('updated_at') else None
                    }
                }
                
                logger.info(f"📊 Retrieved 64D vector for customer {customer_id} (confidence: {result['metadata']['confidence_score']:.2f})")
                return result
            
            logger.info(f"📊 No vector found for customer {customer_id}")
            return None
            
        except Exception as e:
            logger.error(f"Error getting user vector: {e}")
            return None
    
    async def update_user_profile_from_interaction(self, customer_id: int, item_id: int, interaction_type: str) -> Optional[int]:
        """
        Records a user interaction and triggers the taste cloud update logic in the database.
        This is the primary method for updating a user's taste profile.
        """
        try:
            if not self.pg_connection:
                await self.connect()
            
            # The 'update_user_vector_from_interaction' function in SQL does all the heavy lifting:
            # 1. Records the interaction.
            # 2. Finds the item's vector.
            # 3. Finds the user's closest taste cloud.
            # 4. If close enough, updates the cloud. If not, creates a new one.
            # It returns the ID of the cloud that was affected.
            query = f"""
                SELECT {self.schema}.update_user_vector_from_interaction($1, $2, $3);
            """
            
            affected_cloud_id = await self.pg_connection.fetchval(query, customer_id, item_id, interaction_type)

            if affected_cloud_id:
                logger.info(f"✅ Customer {customer_id} profile updated by item {item_id}. Affected cloud: {affected_cloud_id}.")
                return affected_cloud_id
            else:
                logger.warning(f"⚠️ Customer profile update for {customer_id} with item {item_id} did not affect any cloud.")
                return None
            
        except Exception as e:
            logger.error(f"❌ Database error updating customer profile for {customer_id}: {e}")
            # Consider more specific error handling here
            raise e
    
    async def save_user_taste_vector(self, customer_id: int, taste_vector: np.ndarray, 
                                   confidence_score: float = 0.0, metadata: Dict = None) -> bool:
        """DEPRECATED: This method interacts with the old single-vector user profile table."""
        logger.warning("DEPRECATED: save_user_taste_vector is called. Use taste clouds instead.")
        return False
    
    # ==========================================
    # RECOMMENDATION GENERATION
    # ==========================================
    
    async def get_vector_recommendations(self, user_vector: np.ndarray, context: str = None, 
                                       limit: int = 10, personality: str = 'balanced') -> List[Dict]:
        """DEPRECATED: This method uses a single vector. Use get_cloud_recommendations instead."""
        logger.warning("DEPRECATED: get_vector_recommendations is called. Use get_cloud_recommendations instead.")
        return []
    
    # ==========================================
    # DATA ACCESS & INTERACTIONS
    # ==========================================
    
    async def record_interaction(self, customer_id: int, item_id: int, interaction_type: str,
                               quantity: int = 1, context: str = None) -> bool:
        """
        DEPRECATED. Use update_user_profile_from_interaction, which also records the interaction.
        """
        logger.warning("DEPRECATED: record_interaction is called. Use update_user_profile_from_interaction instead.")
        return False
    
    async def get_item_flavor_vector(self, item_id: int) -> Optional[np.ndarray]:
        """Get item's 64-dimensional flavor vector"""
        try:
            if not self.pg_connection:
                await self.connect()
            
            query = f"""
                SELECT flavor_vector 
                FROM {self.schema}.item_flavor_vectors
                WHERE item_id = $1
            """
            
            row = await self.pg_connection.fetchrow(query, item_id)
            
            if row:
                return np.array(row['flavor_vector'], dtype=np.float32)
            
            return None
            
        except Exception as e:
            logger.error(f"Error getting item vector: {e}")
            return None
    
    async def save_item_flavor_vector(self, item_id: int, flavor_vector: np.ndarray) -> bool:
        """Save item's 64-dimensional flavor vector"""
        try:
            if flavor_vector.shape[0] != self.vector_dimensions:
                raise ValueError(f"Vector must be {self.vector_dimensions}-dimensional")
            
            if not self.pg_connection:
                await self.connect()
            
            # Extract segment profiles
            bio_profile = flavor_vector[0:16].tolist()
            semantic_profile = flavor_vector[16:32].tolist()
            contextual_profile = flavor_vector[32:48].tolist()
            meta_profile = flavor_vector[48:64].tolist()
            
            query = f"""
                INSERT INTO {self.schema}.item_flavor_vectors (
                    item_id, flavor_vector, bio_profile, semantic_profile,
                    contextual_profile, meta_profile, created_at, updated_at
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, NOW(), NOW()
                )
                ON CONFLICT (item_id)
                DO UPDATE SET 
                    flavor_vector = EXCLUDED.flavor_vector,
                    bio_profile = EXCLUDED.bio_profile,
                    semantic_profile = EXCLUDED.semantic_profile,
                    contextual_profile = EXCLUDED.contextual_profile,
                    meta_profile = EXCLUDED.meta_profile,
                    updated_at = NOW()
                RETURNING id
            """
            
            result = await self.pg_connection.fetchval(
                query,
                item_id,
                flavor_vector.tolist(),
                bio_profile,
                semantic_profile,
                contextual_profile,
                meta_profile
            )
            
            logger.info(f"📊 Saved flavor vector for item {item_id} (ID: {result})")
            return True
            
        except Exception as e:
            logger.error(f"Error saving item vector: {e}")
            return False
    
    # ==========================================
    # USER STATISTICS
    # ==========================================
    
    async def get_user_stats(self, customer_id: int) -> Dict:
        """Get comprehensive user statistics, including cloud info."""
        try:
            if not self.pg_connection:
                await self.connect()
            
            # Existing stats query
            stats_query = f"""
                SELECT 
                    confidence_score,
                    total_interactions,
                    taste_personality,
                    last_interaction_at,
                    created_at
                FROM {self.schema}.user_taste_vectors
                WHERE customer_id = $1
            """
            stats_row = await self.pg_connection.fetchrow(stats_query, customer_id)
            
            # New: cloud count and most-active cloud
            cloud_query = f"""
                SELECT cloud_id, interaction_ct
                FROM {self.schema}.user_taste_clouds
                WHERE customer_id = $1
                ORDER BY interaction_ct DESC
            """
            cloud_rows = await self.pg_connection.fetch(cloud_query, customer_id)
            cloud_count = len(cloud_rows)
            top_cloud_id = cloud_rows[0]["cloud_id"] if cloud_rows else None

            # Existing interaction breakdown stays the same
            interactions_query = f"""
                SELECT 
                    interaction_type,
                    COUNT(*) as count,
                    MAX(interaction_timestamp) as last_interaction
                FROM {self.schema}.user_interactions
                WHERE customer_id = $1
                GROUP BY interaction_type
                ORDER BY count DESC
            """
            interaction_rows = await self.pg_connection.fetch(interactions_query, customer_id)

            base_stats = {
                'customer_id': customer_id,
                'cloud_count': cloud_count,
                'top_cloud_id': top_cloud_id,
                'interaction_breakdown': {row['interaction_type']: {
                    'count': int(row['count']),
                    'last_interaction': row['last_interaction'].isoformat() if row['last_interaction'] else None
                } for row in interaction_rows}
            }
            
            if stats_row:
                base_stats.update({
                    'confidence_score': float(stats_row['confidence_score'] or 0.0),
                    'total_interactions': int(stats_row['total_interactions'] or 0),
                    'personality': stats_row['taste_personality'] or 'balanced',
                    'last_interaction': stats_row['last_interaction_at'].isoformat() if stats_row['last_interaction_at'] else None,
                    'member_since': stats_row['created_at'].isoformat() if stats_row['created_at'] else None,
                })
            else:
                base_stats.update({
                    'confidence_score': 0.0,
                    'total_interactions': 0,
                    'personality': 'balanced',
                    'last_interaction': None,
                    'member_since': None,
                })
            return base_stats
        except Exception as e:
            logger.error(f"Error getting user stats: {e}")
            return {'error': str(e)}
    
    # ==========================================
    # SYSTEM OPERATIONS
    # ==========================================
    
    async def test_connection(self) -> bool:
        """Test database connection and vector operations"""
        try:
            if not self.pg_connection:
                await self.connect()
            
            # Test basic query
            result = await self.pg_connection.fetchval("SELECT 1")
            
            # Test vector extension
            vector_test = await self.pg_connection.fetchval(
                "SELECT '[1,2,3]'::vector <-> '[1,2,4]'::vector"
            )
            
            logger.info(f"✅ Database connection test passed (vector distance: {vector_test})")
            return result == 1
            
        except Exception as e:
            logger.error(f"Database connection test failed: {e}")
            return False
    
    async def get_system_stats(self) -> Dict:
        """Get system-wide statistics"""
        try:
            if not self.pg_connection:
                await self.connect()
            
            stats_query = f"""
                SELECT 
                    (SELECT COUNT(*) FROM {self.schema}.user_taste_vectors) as total_users,
                    (SELECT COUNT(*) FROM {self.schema}.item_flavor_vectors) as total_items,
                    (SELECT COUNT(*) FROM {self.schema}.user_interactions) as total_interactions,
                    (SELECT AVG(confidence_score) FROM {self.schema}.user_taste_vectors) as avg_confidence,
                    (SELECT COUNT(*) FROM {self.schema}.vector_similarity_cache WHERE expires_at > NOW()) as cached_similarities
            """
            
            row = await self.pg_connection.fetchrow(stats_query)
            
            return {
                'total_users': int(row['total_users'] or 0),
                'total_items': int(row['total_items'] or 0),
                'total_interactions': int(row['total_interactions'] or 0),
                'average_confidence': float(row['avg_confidence'] or 0.0),
                'cached_similarities': int(row['cached_similarities'] or 0),
                'vector_dimensions': self.vector_dimensions,
                'schema': self.schema
            }
            
        except Exception as e:
            logger.error(f"Error getting system stats: {e}")
            return {'error': str(e)}

    # ==========================================
    # CLOUD SUPPORT (multi-profile taste clusters)
    # ==========================================

    async def list_taste_clouds(self, customer_id: int) -> List[Dict]:
        """Return all taste-cloud centroids and metadata for a user."""
        try:
            if not self.pg_connection:
                await self.connect()

            query = f"""
                SELECT cloud_id, centroid, interaction_ct, label, created_at, updated_at
                FROM {self.schema}.user_taste_clouds
                WHERE customer_id = $1
                ORDER BY created_at
            """
            rows = await self.pg_connection.fetch(query, customer_id)
            return [
                {
                    "cloud_id": r["cloud_id"],
                    "label": r["label"],
                    "interaction_ct": r["interaction_ct"],
                    "created_at": r["created_at"].isoformat() if r["created_at"] else None,
                    "updated_at": r["updated_at"].isoformat() if r["updated_at"] else None,
                    "centroid": list(r["centroid"])
                }
                for r in rows
            ]
        except Exception as e:
            logger.error(f"Error listing taste clouds: {e}")
            return []

    async def get_cloud_recommendations(self, cloud_id: int, limit: int = 10) -> List[Dict]:
        """Fetch recommendations relative to a chosen taste-cloud."""
        try:
            if not self.pg_connection:
                await self.connect()
            query = f"SELECT * FROM {self.schema}.get_cloud_recommendations($1, $2)"
            rows = await self.pg_connection.fetch(query, cloud_id, limit)
            return [dict(row) for row in rows]
        except Exception as e:
            logger.error(f"Error getting cloud recommendations: {e}")
            return []

# Global database adapter instance
vector_db = VectorDatabaseAdapter() 