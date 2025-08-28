"""
Real Chemical ML System for Zorgo
Integrates with Open Food Facts API for molecular-level food recommendations
Features:
- Nutritional analysis and optimization
- Molecular compatibility scoring  
- Rate-limited API client with caching
- Health-based recommendation scoring
- NOVA processing levels and Nutri-Score integration
"""

import asyncio
import aiohttp
import time
import hashlib
import json
import numpy as np
from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass, field
from datetime import datetime, timedelta
import logging
from collections import defaultdict
import pickle
import os

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class NutritionalProfile:
    """Nutritional profile of a food item"""
    item_id: int
    calories_per_100g: Optional[float] = None
    proteins_per_100g: Optional[float] = None
    carbs_per_100g: Optional[float] = None
    fats_per_100g: Optional[float] = None
    fiber_per_100g: Optional[float] = None
    sodium_per_100g: Optional[float] = None
    sugars_per_100g: Optional[float] = None
    saturated_fat_per_100g: Optional[float] = None
    nutri_score: Optional[str] = None  # A, B, C, D, E
    nova_group: Optional[int] = None   # 1, 2, 3, 4 (processing level)
    additives_count: Optional[int] = None
    ingredients_count: Optional[int] = None
    health_score: Optional[float] = None  # Our computed health score 0-1
    last_updated: datetime = field(default_factory=datetime.now)

@dataclass 
class RateLimitedClient:
    """Rate-limited client for Open Food Facts API"""
    requests_per_minute: int = 60
    max_concurrent: int = 10
    
    def __init__(self):
        self.request_times = []
        self.session = None
        self.semaphore = asyncio.Semaphore(self.max_concurrent)
        
    async def __aenter__(self):
        self.session = aiohttp.ClientSession(
            timeout=aiohttp.ClientTimeout(total=10),
            headers={
                'User-Agent': 'Zorgo-ML-API/1.0 (contact@zorgo.com)'
            }
        )
        return self
        
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    async def _wait_for_rate_limit(self):
        """Ensure we don't exceed rate limits"""
        now = time.time()
        
        # Clean old requests (older than 1 minute)
        self.request_times = [t for t in self.request_times if now - t < 60]
        
        # If we're at the limit, wait
        if len(self.request_times) >= self.requests_per_minute:
            wait_time = 60 - (now - self.request_times[0])
            if wait_time > 0:
                logger.info(f"🕒 Rate limit reached, waiting {wait_time:.1f}s")
                await asyncio.sleep(wait_time)
                
        self.request_times.append(now)
    
    async def get_product(self, barcode: str) -> Optional[Dict]:
        """Get product data from Open Food Facts"""
        async with self.semaphore:
            await self._wait_for_rate_limit()
            
            url = f"https://world.openfoodfacts.org/api/v2/product/{barcode}.json"
            
            try:
                async with self.session.get(url) as response:
                    if response.status == 200:
                        data = await response.json()
                        if data.get('status') == 1:  # Product found
                            return data.get('product')
                    return None
            except Exception as e:
                logger.error(f"Error fetching product {barcode}: {e}")
                return None

    async def search_products(self, query: str, limit: int = 20) -> List[Dict]:
        """Search for products by name"""
        async with self.semaphore:
            await self._wait_for_rate_limit()
            
            url = f"https://world.openfoodfacts.org/cgi/search.pl"
            params = {
                'search_terms': query,
                'search_simple': 1,
                'action': 'process',
                'json': 1,
                'page_size': limit
            }
            
            try:
                async with self.session.get(url, params=params) as response:
                    if response.status == 200:
                        data = await response.json()
                        return data.get('products', [])
                    return []
            except Exception as e:
                logger.error(f"Error searching products for '{query}': {e}")
                return []

class ChemicalMLSystem:
    """Advanced Chemical ML system with Open Food Facts integration"""
    
    def __init__(self, cache_dir: str = "chemical_ml_cache"):
        self.cache_dir = cache_dir
        self.nutritional_profiles: Dict[int, NutritionalProfile] = {}
        self.item_to_barcode: Dict[int, str] = {}  # Menu item_id -> barcode mapping
        self.rate_limited_client = None
        
        # Create cache directory
        os.makedirs(cache_dir, exist_ok=True)
        
        # Load cached data
        self._load_cache()
        
        # User health preferences cache
        self.user_health_profiles: Dict[str, Dict] = defaultdict(dict)
        
        logger.info("🧬 Chemical ML System initialized")
    
    def _load_cache(self):
        """Load cached nutritional profiles"""
        cache_file = os.path.join(self.cache_dir, "nutritional_profiles.pkl")
        barcode_file = os.path.join(self.cache_dir, "barcode_mapping.pkl")
        
        try:
            if os.path.exists(cache_file):
                with open(cache_file, 'rb') as f:
                    self.nutritional_profiles = pickle.load(f)
                logger.info(f"📊 Loaded {len(self.nutritional_profiles)} cached nutritional profiles")
            
            if os.path.exists(barcode_file):
                with open(barcode_file, 'rb') as f:
                    self.item_to_barcode = pickle.load(f)
                logger.info(f"🔗 Loaded {len(self.item_to_barcode)} barcode mappings")
                    
        except Exception as e:
            logger.error(f"Error loading cache: {e}")
    
    def _save_cache(self):
        """Save nutritional profiles to cache"""
        try:
            cache_file = os.path.join(self.cache_dir, "nutritional_profiles.pkl")
            barcode_file = os.path.join(self.cache_dir, "barcode_mapping.pkl")
            
            with open(cache_file, 'wb') as f:
                pickle.dump(self.nutritional_profiles, f)
                
            with open(barcode_file, 'wb') as f:
                pickle.dump(self.item_to_barcode, f)
                
            logger.info(f"💾 Saved {len(self.nutritional_profiles)} profiles to cache")
        except Exception as e:
            logger.error(f"Error saving cache: {e}")
    
    def _calculate_health_score(self, profile: NutritionalProfile) -> float:
        """Calculate health score based on nutritional profile"""
        score = 0.5  # Base score
        
        # Nutri-Score contribution (40% weight)
        if profile.nutri_score:
            nutri_scores = {'A': 1.0, 'B': 0.8, 'C': 0.6, 'D': 0.4, 'E': 0.2}
            score += 0.4 * nutri_scores.get(profile.nutri_score, 0.5)
        
        # NOVA group contribution (30% weight) - lower processing is better
        if profile.nova_group:
            nova_scores = {1: 1.0, 2: 0.8, 3: 0.4, 4: 0.1}
            score += 0.3 * nova_scores.get(profile.nova_group, 0.5)
        
        # Macronutrient balance (20% weight)
        if all([profile.proteins_per_100g, profile.carbs_per_100g, profile.fats_per_100g]):
            # Balanced macros are better
            total_macros = profile.proteins_per_100g + profile.carbs_per_100g + profile.fats_per_100g
            if total_macros > 0:
                protein_ratio = profile.proteins_per_100g / total_macros
                if 0.15 <= protein_ratio <= 0.35:  # Good protein ratio
                    score += 0.2
        
        # Additives penalty (10% weight)
        if profile.additives_count is not None:
            if profile.additives_count == 0:
                score += 0.1
            elif profile.additives_count > 10:
                score -= 0.1
        
        return max(0.0, min(1.0, score))  # Clamp between 0 and 1
    
    async def _fetch_nutritional_data(self, item_name: str, item_id: int) -> Optional[NutritionalProfile]:
        """Fetch nutritional data from Open Food Facts"""
        if not self.rate_limited_client:
            self.rate_limited_client = RateLimitedClient()
        
        async with self.rate_limited_client:
            # Search for the product
            products = await self.rate_limited_client.search_products(item_name, limit=5)
            
            if not products:
                logger.info(f"🔍 No products found for '{item_name}'")
                return None
            
            # Take the first result (best match)
            product = products[0]
            barcode = product.get('code', '')
            
            if barcode:
                self.item_to_barcode[item_id] = barcode
            
            # Extract nutritional information
            nutriments = product.get('nutriments', {})
            
            profile = NutritionalProfile(
                item_id=item_id,
                calories_per_100g=nutriments.get('energy-kcal_100g'),
                proteins_per_100g=nutriments.get('proteins_100g'),
                carbs_per_100g=nutriments.get('carbohydrates_100g'),
                fats_per_100g=nutriments.get('fat_100g'),
                fiber_per_100g=nutriments.get('fiber_100g'),
                sodium_per_100g=nutriments.get('sodium_100g'),
                sugars_per_100g=nutriments.get('sugars_100g'),
                saturated_fat_per_100g=nutriments.get('saturated-fat_100g'),
                nutri_score=product.get('nutriscore_grade', '').upper() or None,
                nova_group=product.get('nova_group'),
                additives_count=len(product.get('additives_tags', [])),
                ingredients_count=len(product.get('ingredients', []))
            )
            
            # Calculate health score
            profile.health_score = self._calculate_health_score(profile)
            
            logger.info(f"🧬 Fetched nutritional data for '{item_name}' - Health Score: {profile.health_score:.2f}")
            return profile
    
    async def get_nutritional_profile(self, item_id: int, item_name: str) -> Optional[NutritionalProfile]:
        """Get or fetch nutritional profile for an item"""
        
        # Check cache first
        if item_id in self.nutritional_profiles:
            profile = self.nutritional_profiles[item_id]
            # Check if cache is fresh (less than 7 days old)
            if datetime.now() - profile.last_updated < timedelta(days=7):
                return profile
        
        # Fetch from API
        profile = await self._fetch_nutritional_data(item_name, item_id)
        
        if profile:
            self.nutritional_profiles[item_id] = profile
            self._save_cache()
        
        return profile
    
    async def has_chemical_profile(self, item_id: int) -> bool:
        """Check if we have or can get chemical profile for this item"""
        return (item_id in self.nutritional_profiles or 
                item_id in self.item_to_barcode)
    
    def _calculate_compatibility_score(self, profile: NutritionalProfile, 
                                     context: Dict, user_health_prefs: Dict) -> float:
        """Calculate how compatible this item is with user context and preferences"""
        
        if not profile or profile.health_score is None:
            return 0.5  # Neutral score for unknown items
        
        base_score = profile.health_score
        
        # Context adjustments
        health_conscious = context.get('health_conscious', 0.5)
        mood_score = context.get('mood_score', 0.7)
        time_constraint = context.get('time_constraint', 0.5)
        
        # Health consciousness adjustment
        if health_conscious > 0.7:
            # User wants healthy food - boost healthy items
            if profile.health_score > 0.7:
                base_score += 0.2
            elif profile.health_score < 0.4:
                base_score -= 0.3
        elif health_conscious < 0.4:
            # User wants comfort food - be more lenient
            base_score = max(base_score, 0.4)
        
        # Mood adjustment
        if mood_score < 0.4:
            # Bad mood - comfort food gets a boost
            if profile.nova_group and profile.nova_group >= 3:
                base_score += 0.1
        
        # Time constraint adjustment  
        if time_constraint > 0.8:
            # Lots of time - can appreciate complex/healthy items
            if profile.ingredients_count and profile.ingredients_count > 5:
                base_score += 0.1
        elif time_constraint < 0.3:
            # Rushed - simpler items are better
            if profile.nova_group and profile.nova_group <= 2:
                base_score += 0.1
        
        return max(0.0, min(1.0, base_score))
    
    async def get_recommendations(self, user_id: str, context: Dict = None,
                                top_k: int = 10, exclude_items: List[int] = None,
                                menu_items: List[Dict] = None) -> List[Dict]:
        """Get chemical-based recommendations with real nutritional analysis"""
        
        if exclude_items is None:
            exclude_items = []
        if context is None:
            context = {}
        if menu_items is None:
            # Import here to avoid circular imports
            from .supabase_menu_loader import supabase_menu_loader
            menu_items = supabase_menu_loader.get_menu_items()
        
        user_health_prefs = self.user_health_profiles.get(user_id, {})
        recommendations = []
        
        # Process items in batches to manage API rate limits
        batch_size = 5
        for i in range(0, len(menu_items), batch_size):
            batch = menu_items[i:i + batch_size]
            batch_tasks = []
            
            for item in batch:
                item_id = item['item_id']
                
                if item_id in exclude_items:
                    continue
                
                # Get nutritional profile (may trigger API call)
                task = self.get_nutritional_profile(item_id, item['name'])
                batch_tasks.append((item, task))
            
            # Wait for batch to complete
            for item, task in batch_tasks:
                try:
                    profile = await task
                    
                    # Calculate compatibility score
                    score = self._calculate_compatibility_score(profile, context, user_health_prefs)
                    
                    recommendations.append({
                        'item_id': item['item_id'],
                        'name': item['name'],
                        'price': item['price'],
                        'score': float(score),
                        'chemical_profile': profile is not None,
                        'health_score': float(profile.health_score) if profile and profile.health_score else None,
                        'nutri_score': profile.nutri_score if profile else None,
                        'nova_group': profile.nova_group if profile else None,
                        'nutritional_data': {
                            'calories_per_100g': profile.calories_per_100g if profile else None,
                            'proteins_per_100g': profile.proteins_per_100g if profile else None,
                            'carbs_per_100g': profile.carbs_per_100g if profile else None,
                            'fats_per_100g': profile.fats_per_100g if profile else None,
                        } if profile else None
                    })
                    
                except Exception as e:
                    logger.error(f"Error processing item {item['item_id']}: {e}")
                    # Add fallback recommendation
                    recommendations.append({
                        'item_id': item['item_id'],
                        'name': item['name'],
                        'price': item['price'],
                        'score': 0.5,  # Neutral score
                        'chemical_profile': False,
                        'health_score': None,
                        'nutri_score': None,
                        'nova_group': None,
                        'nutritional_data': None
                    })
            
            # Small delay between batches to be respectful to API
            if i + batch_size < len(menu_items):
                await asyncio.sleep(0.5)
        
        # Sort by score and return top_k
        recommendations.sort(key=lambda x: x['score'], reverse=True)
        top_recommendations = recommendations[:top_k]
        
        logger.info(f"🧬 Generated {len(top_recommendations)} chemical ML recommendations for user {user_id}")
        return top_recommendations
    
    def update_user_health_preferences(self, user_id: str, feedback: Dict):
        """Update user health preferences based on feedback"""
        if user_id not in self.user_health_profiles:
            self.user_health_profiles[user_id] = {
                'preferred_nutri_scores': defaultdict(int),
                'preferred_nova_groups': defaultdict(int),
                'health_consciousness': 0.5
            }
        
        profile = self.user_health_profiles[user_id]
        
        # Update based on liked/disliked items
        item_id = feedback.get('item_id')
        liked = feedback.get('liked', False)
        
        if item_id in self.nutritional_profiles:
            item_profile = self.nutritional_profiles[item_id]
            
            if liked:
                if item_profile.nutri_score:
                    profile['preferred_nutri_scores'][item_profile.nutri_score] += 1
                if item_profile.nova_group:
                    profile['preferred_nova_groups'][item_profile.nova_group] += 1
                
                # Adjust health consciousness
                if item_profile.health_score and item_profile.health_score > 0.7:
                    profile['health_consciousness'] = min(1.0, profile['health_consciousness'] + 0.05)
            else:
                # Disliked - opposite adjustments
                if item_profile.health_score and item_profile.health_score < 0.4:
                    profile['health_consciousness'] = max(0.0, profile['health_consciousness'] - 0.05)
    
    def get_system_stats(self) -> Dict:
        """Get system statistics"""
        profiles_with_data = sum(1 for p in self.nutritional_profiles.values() 
                               if p.health_score is not None)
        
        return {
            'total_profiles_cached': len(self.nutritional_profiles),
            'profiles_with_nutritional_data': profiles_with_data,
            'barcode_mappings': len(self.item_to_barcode),
            'users_with_health_prefs': len(self.user_health_profiles),
            'cache_directory': self.cache_dir
        }

# Global instance
chemical_ml_system = ChemicalMLSystem() 