"""
Upstash Redis Cache for Zorgo ML System
Optimized for 64-dimensional food recommendation vectors
Supports both REST API and Redis protocol for maximum performance
"""

import os
import json
import pickle
import hashlib
import asyncio
from typing import Dict, List, Optional, Any
from datetime import datetime, timedelta
import logging
import numpy as np
import httpx
import redis.asyncio as redis

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class UpstashVectorCache:
    """High-performance Upstash Redis cache for 64-dimensional vectors"""
    
    def __init__(self):
        # Upstash connection details from environment
        self.rest_url = os.getenv('UPSTASH_REDIS_REST_URL')
        self.rest_token = os.getenv('UPSTASH_REDIS_REST_TOKEN') 
        self.redis_url = os.getenv('UPSTASH_REDIS_URL')
        
        if not self.rest_url or not self.rest_token:
            raise ValueError("Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN")
        
        # Initialize REST client (primary)
        self.rest_client = httpx.AsyncClient(
            base_url=self.rest_url,
            headers={"Authorization": f"Bearer {self.rest_token}"},
            timeout=30.0
        )
        
        # Initialize Redis protocol client (fallback)
        self.redis_client = None
        if self.redis_url:
            try:
                self.redis_client = redis.from_url(
                    self.redis_url, 
                    decode_responses=False,
                    socket_keepalive=True,
                    socket_keepalive_options={}
                )
            except Exception as e:
                logger.warning(f"Redis protocol client failed: {e}")
        
        # Cache TTL configuration (optimized for food recommendations)
        self.user_vector_ttl = 7200    # 2 hours - user taste vectors
        self.similarity_ttl = 1800     # 30 minutes - similarity scores
        self.usda_data_ttl = 86400     # 24 hours - USDA ingredient data
        self.item_vector_ttl = 43200   # 12 hours - item flavor vectors
        
        # Key prefixes for organized storage
        self.prefixes = {
            'user_vector': 'uv:',
            'item_vector': 'iv:',
            'similarity': 'sim:',
            'usda': 'usda:',
            'personality': 'pers:'
        }
        
        logger.info("✅ Upstash vector cache initialized")
    
    async def _rest_command(self, command: str, *args) -> Any:
        """Execute Redis command via Upstash REST API"""
        try:
            cmd_args = [command] + list(args)
            response = await self.rest_client.post("", json=cmd_args)
            response.raise_for_status()
            
            result = response.json()
            return result.get("result")
            
        except Exception as e:
            logger.error(f"Upstash REST error: {e}")
            raise
    
    async def _redis_command(self, command: str, *args, use_rest_fallback: bool = True) -> Any:
        """Execute command with Redis protocol, fallback to REST"""
        try:
            if self.redis_client:
                if command.upper() == 'SETEX':
                    return await self.redis_client.setex(*args)
                elif command.upper() == 'GET':
                    return await self.redis_client.get(*args)
                elif command.upper() == 'DELETE':
                    return await self.redis_client.delete(*args)
                elif command.upper() == 'PING':
                    return await self.redis_client.ping()
                else:
                    return await self.redis_client.execute_command(command, *args)
            else:
                raise Exception("Redis protocol not available")
                
        except Exception as e:
            if use_rest_fallback:
                logger.debug(f"Protocol failed, using REST: {e}")
                return await self._rest_command(command, *args)
            else:
                raise
    
    # ==========================================
    # 64-DIMENSIONAL VECTOR OPERATIONS
    # ==========================================
    
    def _serialize_vector(self, vector: np.ndarray) -> bytes:
        """Serialize 64-dimensional vector efficiently"""
        # Ensure exactly 64 dimensions
        if vector.shape[0] != 64:
            raise ValueError(f"Vector must be 64-dimensional, got {vector.shape[0]}")
        
        # Convert to float32 for consistent precision and smaller size
        return pickle.dumps(vector.astype(np.float32))
    
    def _deserialize_vector(self, data: bytes) -> np.ndarray:
        """Deserialize bytes back to 64-dimensional vector"""
        if isinstance(data, str):
            # Handle base64 from REST API
            import base64
            data = base64.b64decode(data)
        
        vector = pickle.loads(data)
        
        # Validate dimensions
        if vector.shape[0] != 64:
            raise ValueError(f"Cached vector has wrong dimensions: {vector.shape[0]}")
        
        return vector
    
    def _hash_vector(self, vector: np.ndarray) -> str:
        """Create hash for vector integrity checking"""
        return hashlib.md5(vector.astype(np.float32).tobytes()).hexdigest()[:16]
    
    def _extract_vector_segments(self, vector: np.ndarray) -> Dict[str, np.ndarray]:
        """Extract 64-dimensional vector segments"""
        return {
            'bio': vector[0:16],      # USDA nutritional + molecular taste data
            'semantic': vector[16:32],      # Ingredients, cuisines, preparations  
            'contextual': vector[32:48],    # Time, mood, health goals
            'meta': vector[48:64]           # Confidence, personality, restrictions
        }
    
    # ==========================================
    # USER VECTOR CACHING
    # ==========================================
    
    async def cache_user_vector(self, user_id: str, taste_vector: np.ndarray, 
                               metadata: Dict = None) -> bool:
        """Cache user's 64-dimensional taste vector"""
        try:
            # Validate vector
            if taste_vector.shape[0] != 64:
                raise ValueError(f"User vector must be 64-dimensional, got {taste_vector.shape[0]}")
            
            cache_key = f"{self.prefixes['user_vector']}{user_id}"
            
            # Extract segments for analysis
            segments = self._extract_vector_segments(taste_vector)
            
            cache_data = {
                'user_id': user_id,
                'taste_vector': taste_vector,
                'segments': segments,
                'metadata': metadata or {},
                'cached_at': datetime.now().isoformat(),
                'vector_hash': self._hash_vector(taste_vector),
                'dimensions': 64
            }
            
            # Serialize and cache with TTL
            serialized = pickle.dumps(cache_data)
            await self._redis_command('SETEX', cache_key, self.user_vector_ttl, serialized)
            
            logger.info(f"🔴 Cached 64D user vector for {user_id} (TTL: {self.user_vector_ttl}s)")
            return True
            
        except Exception as e:
            logger.error(f"Error caching user vector: {e}")
            return False
    
    async def get_user_vector(self, user_id: str) -> Optional[Dict]:
        """Get cached user vector with integrity check"""
        try:
            cache_key = f"{self.prefixes['user_vector']}{user_id}"
            cached_data = await self._redis_command('GET', cache_key)
            
            if cached_data:
                data = pickle.loads(cached_data)
                
                # Verify vector integrity
                vector_hash = self._hash_vector(data['taste_vector'])
                if vector_hash == data.get('vector_hash'):
                    logger.info(f"🔴 ✅ Cache hit: 64D vector for {user_id}")
                    return data
                else:
                    logger.warning(f"🔴 ⚠️ Vector integrity failed for {user_id}")
                    await self._redis_command('DELETE', cache_key)
            
            logger.info(f"🔴 ❌ Cache miss: {user_id}")
            return None
            
        except Exception as e:
            logger.error(f"Error getting user vector: {e}")
            return None
    
    # ==========================================
    # SIMILARITY CACHING
    # ==========================================
    
    async def cache_similarity_batch(self, user_id: str, similarities: List[Dict]) -> bool:
        """Cache multiple similarity scores efficiently"""
        try:
            # Use pipeline for batch operations
            if self.redis_client:
                pipe = self.redis_client.pipeline()
                
                for sim in similarities:
                    cache_key = f"{self.prefixes['similarity']}{user_id}:{sim['item_id']}"
                    sim_data = {
                        'user_id': user_id,
                        'item_id': sim['item_id'],
                        'bio_sim': sim.get('bio_similarity', 0.0),
                        'semantic_sim': sim.get('semantic_similarity', 0.0),
                        'contextual_sim': sim.get('contextual_similarity', 0.0),
                        'unified_sim': sim.get('unified_similarity', 0.0),
                        'cached_at': datetime.now().isoformat()
                    }
                    
                    serialized = pickle.dumps(sim_data)
                    pipe.setex(cache_key, self.similarity_ttl, serialized)
                
                await pipe.execute()
                logger.info(f"🔴 Batch cached {len(similarities)} similarities for {user_id}")
                return True
            else:
                # Fallback to individual REST calls
                for sim in similarities:
                    await self.cache_similarity_score(user_id, sim['item_id'], sim)
                return True
                
        except Exception as e:
            logger.error(f"Error batch caching similarities: {e}")
            return False
    
    async def cache_similarity_score(self, user_id: str, item_id: int, scores: Dict) -> bool:
        """Cache individual similarity score"""
        try:
            cache_key = f"{self.prefixes['similarity']}{user_id}:{item_id}"
            
            sim_data = {
                'user_id': user_id,
                'item_id': item_id,
                'bio_sim': scores.get('bio_similarity', 0.0),
                'semantic_sim': scores.get('semantic_similarity', 0.0),
                'contextual_sim': scores.get('contextual_similarity', 0.0),
                'unified_sim': scores.get('unified_similarity', 0.0),
                'cached_at': datetime.now().isoformat()
            }
            
            serialized = pickle.dumps(sim_data)
            await self._redis_command('SETEX', cache_key, self.similarity_ttl, serialized)
            
            return True
            
        except Exception as e:
            logger.error(f"Error caching similarity: {e}")
            return False
    
    # ==========================================
    # USDA DATA CACHING
    # ==========================================
    
    async def cache_usda_ingredient(self, ingredient_name: str, usda_data: Dict) -> bool:
        """Cache USDA ingredient data for nutritional vector generation"""
        try:
            cache_key = f"{self.prefixes['usda']}{ingredient_name.lower().replace(' ', '_')}"
            
            cache_data = {
                'ingredient_name': ingredient_name,
                'usda_data': usda_data,
                'cached_at': datetime.now().isoformat()
            }
            
            serialized = pickle.dumps(cache_data)
            await self._redis_command('SETEX', cache_key, self.usda_data_ttl, serialized)
            
            logger.info(f"🔴 Cached USDA data: {ingredient_name}")
            return True
            
        except Exception as e:
            logger.error(f"Error caching USDA data: {e}")
            return False
    
    async def get_usda_ingredient(self, ingredient_name: str) -> Optional[Dict]:
        """Get cached USDA ingredient data"""
        try:
            cache_key = f"{self.prefixes['usda']}{ingredient_name.lower().replace(' ', '_')}"
            cached_data = await self._redis_command('GET', cache_key)
            
            if cached_data:
                data = pickle.loads(cached_data)
                logger.info(f"🔴 ✅ USDA cache hit: {ingredient_name}")
                return data
            
            return None
            
        except Exception as e:
            logger.error(f"Error getting USDA data: {e}")
            return None
    
    # ==========================================
    # CACHE MANAGEMENT
    # ==========================================
    
    async def get_cache_stats(self) -> Dict:
        """Get comprehensive cache statistics"""
        try:
            # Get basic Redis info via REST API
            info_result = await self._rest_command('INFO')
            
            stats = {
                'upstash_connected': True,
                'rest_api_available': True,
                'redis_protocol_available': self.redis_client is not None,
                'vector_dimensions': 64,
                'cache_segments': ['bio', 'semantic', 'contextual', 'meta']
            }
            
            # Count cached items by prefix
            try:
                for cache_type, prefix in self.prefixes.items():
                    keys = await self._rest_command('KEYS', f"{prefix}*")
                    stats[f'cached_{cache_type}s'] = len(keys) if keys else 0
            except Exception as e:
                logger.warning(f"Could not count keys: {e}")
            
            return stats
            
        except Exception as e:
            logger.error(f"Error getting cache stats: {e}")
            return {'upstash_connected': False, 'error': str(e)}
    
    async def ping(self) -> bool:
        """Test Upstash connection"""
        try:
            result = await self._redis_command('PING')
            return result in ['PONG', b'PONG', True]
        except Exception as e:
            logger.error(f"Upstash ping failed: {e}")
            return False
    
    async def invalidate_user_cache(self, user_id: str) -> bool:
        """Clear all cache entries for a user"""
        try:
            patterns = [
                f"{self.prefixes['user_vector']}{user_id}",
                f"{self.prefixes['similarity']}{user_id}:*",
                f"{self.prefixes['personality']}{user_id}*"
            ]
            
            deleted_count = 0
            for pattern in patterns:
                if '*' in pattern:
                    # Get matching keys
                    keys = await self._rest_command('KEYS', pattern)
                    if keys:
                        for key in keys:
                            await self._redis_command('DELETE', key)
                            deleted_count += 1
                else:
                    result = await self._redis_command('DELETE', pattern)
                    deleted_count += result if result else 0
            
            logger.info(f"🔴 Invalidated cache for {user_id} ({deleted_count} keys)")
            return True
            
        except Exception as e:
            logger.error(f"Error invalidating cache: {e}")
            return False
    
    async def close(self):
        """Close connections"""
        try:
            if self.redis_client:
                await self.redis_client.close()
            await self.rest_client.aclose()
            logger.info("🔴 Upstash connections closed")
        except Exception as e:
            logger.error(f"Error closing connections: {e}")

    # ==========================================
    # GENERIC API RESPONSE CACHING
    # ==========================================

    async def cache_api_response(self, cache_key: str, response_data: Any, ttl: int = 600) -> bool:
        """Cache a generic JSON-serializable API response using Upstash."""
        try:
            await self._redis_command('SETEX', cache_key, ttl, json.dumps(response_data))
            logger.info(f"🔴 Cached API response for key: {cache_key} (TTL: {ttl}s)")
            return True
        except Exception as e:
            logger.error(f"Error caching API response for key {cache_key}: {e}")
            return False

    async def get_api_response(self, cache_key: str) -> Optional[Any]:
        """Get a cached API response from Upstash."""
        try:
            cached_data = await self._redis_command('GET', cache_key)
            if cached_data:
                logger.info(f"🔴 ✅ Cache hit: API response for key: {cache_key}")
                if isinstance(cached_data, bytes):
                    return json.loads(cached_data.decode('utf-8'))
                return json.loads(cached_data)

            logger.info(f"🔴 ❌ Cache miss: API response for key: {cache_key}")
            return None
        except Exception as e:
            logger.error(f"Error getting API response from cache for key {cache_key}: {e}")
            return None

# Global cache instance (optional for development)
upstash_cache = None
try:
    upstash_cache = UpstashVectorCache()
    print("✅ Upstash Redis cache initialized successfully")
except Exception as e:
    print(f"⚠️ Upstash Redis cache not available: {e}")
    print("🔄 API will run without caching for development") 