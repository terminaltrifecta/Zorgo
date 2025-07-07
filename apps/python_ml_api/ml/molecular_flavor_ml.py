"""
Molecular Flavor ML System for Zorgo
Uses USDA FoodData Central API to analyze nutritional profiles and derive taste characteristics
Features:
- Umami intensity analysis (protein content, amino acids)
- Saltiness profiling (sodium, minerals)
- Aromatic intensity mapping (fats, flavor carriers)
- Sweetness/bitterness detection (sugars, minerals, vitamins)
- Nutritional similarity scoring
- Taste-based clustering from nutritional data
"""

import asyncio
import aiohttp
import time
import numpy as np
from typing import Dict, List, Optional, Tuple, Set
from dataclasses import dataclass, field
from datetime import datetime, timedelta
import logging
from collections import defaultdict
import pickle
import os
import math

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class FlavorCompound:
    """Represents a flavor compound with its properties"""
    compound_id: str
    name: str
    concentration: float  # mg/100g or ppm
    taste_category: str   # umami, sweet, bitter, sour, salty, aromatic
    intensity_score: float  # 0-1 scale
    molecular_weight: Optional[float] = None
    chemical_formula: Optional[str] = None

@dataclass
class MolecularFlavorProfile:
    """Complete molecular flavor profile of a food item"""
    item_id: int
    item_name: str
    
    # Umami compounds (savory taste)
    umami_compounds: Dict[str, float] = field(default_factory=dict)
    umami_intensity: float = 0.0
    
    # Saltiness compounds
    salt_compounds: Dict[str, float] = field(default_factory=dict)
    saltiness_intensity: float = 0.0
    
    # Sweetness compounds
    sweet_compounds: Dict[str, float] = field(default_factory=dict)
    sweetness_intensity: float = 0.0
    
    # Bitterness compounds
    bitter_compounds: Dict[str, float] = field(default_factory=dict)
    bitterness_intensity: float = 0.0
    
    # Sourness compounds (acids)
    sour_compounds: Dict[str, float] = field(default_factory=dict)
    sourness_intensity: float = 0.0
    
    # Aromatic compounds (smell/flavor)
    aromatic_compounds: Dict[str, float] = field(default_factory=dict)
    aromatic_intensity: float = 0.0
    
    # Mouthfeel compounds (texture)
    mouthfeel_compounds: Dict[str, float] = field(default_factory=dict)
    texture_score: float = 0.0
    
    # Overall flavor fingerprint (vector representation)
    flavor_vector: Optional[np.ndarray] = None
    last_updated: datetime = field(default_factory=datetime.now)

class USDAClient:
    """Rate-limited client for USDA FoodData Central API"""
    
    def __init__(self):
        self.base_url = "https://api.nal.usda.gov/fdc/v1"
        self.api_key = "DEMO_KEY"  # Using demo key for testing - users should get their own
        self.session = None
        self.request_times = []
        self.requests_per_minute = 1000  # USDA API allows 1000 requests/hour
        
    async def __aenter__(self):
        self.session = aiohttp.ClientSession(
            timeout=aiohttp.ClientTimeout(total=15),
            headers={
                'User-Agent': 'Zorgo-Molecular-ML/1.0 (research@zorgo.com)',
                'Accept': 'application/json'
            }
        )
        return self
        
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    async def _wait_for_rate_limit(self):
        """Ensure we don't exceed USDA API rate limits"""
        now = time.time()
        
        # Clean old requests (older than 1 hour for USDA)
        self.request_times = [t for t in self.request_times if now - t < 3600]
        
        # If we're at the limit, wait
        if len(self.request_times) >= self.requests_per_minute:
            wait_time = 3600 - (now - self.request_times[0])
            if wait_time > 0:
                logger.info(f"🕒 USDA API rate limit reached, waiting {wait_time:.1f}s")
                await asyncio.sleep(min(wait_time, 60))  # Cap wait time at 1 minute
                
        self.request_times.append(now)
    
    async def search_food(self, food_name: str) -> Optional[Dict]:
        """Search for food in USDA FoodData Central"""
        await self._wait_for_rate_limit()
        
        try:
            url = f"{self.base_url}/foods/search"
            params = {
                'api_key': self.api_key,
                'query': food_name,
                'pageSize': 5,
                'dataType': ['Foundation', 'SR Legacy']  # Focus on foundational foods
            }
            
            logger.info(f"🔍 USDA API call: {url} with params: {params}")
            
            async with self.session.get(url, params=params) as response:
                logger.info(f"🔍 USDA response status: {response.status}")
                
                if response.status == 200:
                    data = await response.json()
                    logger.info(f"🔍 USDA response foods found: {len(data.get('foods', []))}")
                    
                    foods = data.get('foods', [])
                    if foods:
                        # Return the best match (first result)
                        best_match = foods[0]
                        logger.info(f"✅ USDA found match for '{food_name}': {best_match.get('description', 'No description')}")
                        return best_match
                    else:
                        logger.info(f"📭 USDA returned no results for '{food_name}'")
                else:
                    response_text = await response.text()
                    logger.error(f"❌ USDA API error {response.status}: {response_text}")
                    
                return None
        except Exception as e:
            logger.error(f"Error searching USDA for '{food_name}': {e}")
            return None
    
    async def get_food_compounds(self, food_id: str) -> List[Dict]:
        """Get detailed nutritional data for a specific food from USDA"""
        await self._wait_for_rate_limit()
        
        try:
            url = f"{self.base_url}/food/{food_id}"
            params = {
                'api_key': self.api_key,
                'nutrients': '203,204,205,208,269,291,301,303,304,305,306,307,308,309,312,315,317,318,320,321,322,323,324,325,326,328,329,334,337,338,341,342,343,344,345,346,347'
            }
            
            async with self.session.get(url, params=params) as response:
                if response.status == 200:
                    data = await response.json()
                    
                    # Extract nutritional compounds from USDA format
                    compounds = []
                    food_nutrients = data.get('foodNutrients', [])
                    
                    for nutrient in food_nutrients:
                        nutrient_info = nutrient.get('nutrient', {})
                        amount = nutrient.get('amount', 0)
                        
                        if amount > 0:
                            compounds.append({
                                'name': nutrient_info.get('name', ''),
                                'concentration': amount,
                                'unit': nutrient_info.get('unitName', 'g'),
                                'nutrient_id': nutrient_info.get('id')
                            })
                    
                    logger.info(f"🧪 Found {len(compounds)} nutritional compounds for food {food_id}")
                    return compounds
                    
                return []
        except Exception as e:
            logger.error(f"Error fetching compounds for food {food_id}: {e}")
            return []

class MolecularFlavorML:
    """Advanced ML system using molecular flavor chemistry"""
    
    def __init__(self, cache_dir: str = "molecular_flavor_cache"):
        self.cache_dir = cache_dir
        self.flavor_profiles: Dict[int, MolecularFlavorProfile] = {}
        self.compound_database: Dict[str, FlavorCompound] = {}
        self.usda_client = None
        
        # Create cache directory
        os.makedirs(cache_dir, exist_ok=True)
        
        # Load cached data
        self._load_cache()
        
        # Initialize compound categorization
        self._initialize_compound_categories()
        
        # User molecular taste preferences
        self.user_taste_profiles: Dict[str, Dict] = defaultdict(dict)
        
        logger.info("🧬 Molecular Flavor ML System initialized")
    
    def _initialize_compound_categories(self):
        """Initialize molecular compound categories for taste classification"""
        self.compound_categories = {
            'umami': [
                'glutamic acid', 'glutamate', 'inosine 5-monophosphate', 'imp',
                'guanosine 5-monophosphate', 'gmp', 'disodium guanylate',
                'monosodium glutamate', 'msg', 'mushroom', 'beef extract',
                'yeast extract', 'soy sauce', 'parmesan', 'anchovy',
                'kombu', 'dashi', 'miso', 'aged cheese', 'tomato paste'
            ],
            'salty': [
                'sodium chloride', 'potassium chloride', 'sea salt', 'table salt',
                'sodium', 'potassium', 'magnesium chloride', 'calcium chloride',
                'sodium phosphate', 'sodium citrate', 'sodium acetate',
                'brine', 'pickle', 'cured', 'salted'
            ],
            'sweet': [
                'sucrose', 'fructose', 'glucose', 'maltose', 'lactose',
                'sugar', 'honey', 'maple syrup', 'corn syrup', 'stevia',
                'aspartame', 'saccharin', 'acesulfame', 'sorbitol',
                'xylitol', 'erythritol', 'molasses', 'agave'
            ],
            'bitter': [
                'caffeine', 'quinine', 'naringin', 'limonin', 'tannin',
                'catechin', 'epicatechin', 'chlorogenic acid', 'quinic acid',
                'alkaloid', 'phenol', 'polyphenol', 'flavonoid', 'isoflavone',
                'hop', 'bitter melon', 'grapefruit', 'cocoa', 'dark chocolate'
            ],
            'aromatic': [
                'limonene', 'pinene', 'myrcene', 'linalool', 'geraniol',
                'citronellol', 'eugenol', 'vanillin', 'cinnamaldehyde',
                'menthol', 'camphor', 'thymol', 'carvone', 'anethole',
                'capsaicin', 'piperine', 'allicin', 'sulfur compound',
                'terpene', 'ester', 'aldehyde'
            ]
        }
        
        logger.info(f"📚 Initialized {len(self.compound_categories)} flavor compound categories")
        for category, compounds in self.compound_categories.items():
            logger.info(f"  - {category}: {len(compounds)} compounds")
    
    def _load_cache(self):
        """Load cached molecular profiles"""
        cache_file = os.path.join(self.cache_dir, "molecular_profiles.pkl")
        
        try:
            if os.path.exists(cache_file):
                with open(cache_file, 'rb') as f:
                    self.flavor_profiles = pickle.load(f)
                logger.info(f"📊 Loaded {len(self.flavor_profiles)} cached molecular profiles")
        except Exception as e:
            logger.error(f"Error loading molecular cache: {e}")
    
    def _save_cache(self):
        """Save molecular profiles to cache"""
        try:
            cache_file = os.path.join(self.cache_dir, "molecular_profiles.pkl")
            with open(cache_file, 'wb') as f:
                pickle.dump(self.flavor_profiles, f)
            logger.info(f"💾 Saved {len(self.flavor_profiles)} molecular profiles to cache")
        except Exception as e:
            logger.error(f"Error saving molecular cache: {e}")
    
    def _categorize_nutritional_data(self, nutrient_name: str, concentration: float) -> Tuple[str, float]:
        """Categorize USDA nutritional data into taste categories"""
        nutrient_lower = nutrient_name.lower()
        
        # Map nutritional data to taste sensations
        # Umami (savory) - proteins, amino acids, nucleotides
        umami_nutrients = [
            'protein', 'amino acid', 'glutamic acid', 'aspartic acid', 
            'inosine', 'guanosine', 'riboflavin', 'niacin', 'folate'
        ]
        
        # Salty - sodium and other minerals
        salty_nutrients = [
            'sodium', 'salt', 'potassium', 'chloride', 'magnesium'
        ]
        
        # Sweet - sugars and carbohydrates
        sweet_nutrients = [
            'sugar', 'glucose', 'fructose', 'sucrose', 'lactose', 'maltose',
            'carbohydrate', 'fiber', 'starch'
        ]
        
        # Bitter - certain vitamins, minerals, caffeine
        bitter_nutrients = [
            'caffeine', 'vitamin c', 'vitamin k', 'iron', 'zinc', 'copper',
            'manganese', 'chromium', 'selenium', 'calcium'
        ]
        
        # Aromatic/Fat - fats contribute to flavor carriers and richness
        aromatic_nutrients = [
            'fat', 'saturated fat', 'monounsaturated fat', 'polyunsaturated fat',
            'oleic acid', 'linoleic acid', 'alpha-linolenic acid', 'cholesterol',
            'vitamin a', 'vitamin d', 'vitamin e', 'beta carotene'
        ]
        
        # Check each category
        for umami_term in umami_nutrients:
            if umami_term in nutrient_lower:
                # Protein has high umami impact
                intensity = min(concentration / 100.0, 1.0) if 'protein' in nutrient_lower else min(concentration / 50.0, 1.0)
                return 'umami', intensity
        
        for salty_term in salty_nutrients:
            if salty_term in nutrient_lower:
                # Sodium is very potent for saltiness
                intensity = min(concentration / 1000.0, 1.0) if 'sodium' in nutrient_lower else min(concentration / 500.0, 1.0)
                return 'salty', intensity
        
        for sweet_term in sweet_nutrients:
            if sweet_term in nutrient_lower:
                # Sugars contribute to sweetness
                intensity = min(concentration / 100.0, 1.0) if 'sugar' in nutrient_lower else min(concentration / 200.0, 1.0)
                return 'sweet', intensity
        
        for bitter_term in bitter_nutrients:
            if bitter_term in nutrient_lower:
                # Minerals often have bitter notes
                intensity = min(concentration / 50.0, 1.0) if any(term in nutrient_lower for term in ['iron', 'zinc']) else min(concentration / 100.0, 1.0)
                return 'bitter', intensity
        
        for aromatic_term in aromatic_nutrients:
            if aromatic_term in nutrient_lower:
                # Fats carry flavor compounds
                intensity = min(concentration / 100.0, 1.0) if 'fat' in nutrient_lower else min(concentration / 50.0, 1.0)
                return 'aromatic', intensity
        
        # Default categorization for unknown nutrients
        # Energy-dense nutrients tend to be aromatic/flavorful
        if 'energy' in nutrient_lower or 'calorie' in nutrient_lower:
            return 'aromatic', min(concentration / 1000.0, 1.0)
        
        # Default to aromatic with low intensity
        return 'aromatic', min(concentration / 500.0, 1.0)
    
    def _clean_ingredient_name(self, ingredient: str) -> str:
        """Clean and normalize ingredient names for better FooDB matching"""
        if not ingredient:
            return ""
        
        # Convert to lowercase and strip whitespace
        clean = ingredient.strip().lower()
        
        # Common ingredient name mappings for FooDB
        ingredient_mappings = {
            'carne asada': 'beef',
            'al pastor': 'pork',
            'carnitas': 'pork',
            'chorizo': 'pork sausage',
            'suadero': 'beef',
            'barbacoa': 'beef',
            'ground beef': 'beef',
            'grilled chicken': 'chicken',
            'chicken breast': 'chicken',
            'black beans': 'beans',
            'refried beans': 'beans',
            'pinto beans': 'beans',
            'spanish rice': 'rice',
            'cilantro lime rice': 'rice',
            'mexican rice': 'rice',
            'cheddar cheese': 'cheese',
            'monterey jack': 'cheese',
            'queso fresco': 'cheese',
            'queso': 'cheese',
            'sour cream': 'cream',
            'pico de gallo': 'tomato',
            'salsa verde': 'tomato',
            'salsa roja': 'tomato',
            'guacamole': 'avocado',
            'corn tortilla': 'corn',
            'flour tortilla': 'flour',
            'bell peppers': 'green bell pepper',
            'grilled peppers': 'green bell pepper',
            'jalapeño': 'pepper',
            'jalapeños': 'pepper',
            'chipotle': 'pepper',
            'poblano': 'pepper',
            'lime juice': 'lime',
            'lemon juice': 'lemon',
            'olive oil': 'olive',
            'canola oil': 'oil',
            'vegetable oil': 'oil',
            'sea salt': 'salt',
            'kosher salt': 'salt',
            'table salt': 'salt',
            'garlic powder': 'garlic',
            'onion powder': 'onion',
            'chili powder': 'chili',
            'cumin': 'cumin',
            'paprika': 'pepper',
            'oregano': 'oregano',
            'thyme': 'thyme',
            'bay leaves': 'bay leaf',
            'fresh herbs': 'herbs',
            
            # User-requested FooDB-friendly mappings
            'cilantro': 'coriander',
            'tomato': 'garden tomato',
            'grilled tomatoes': 'garden tomato',
            'onion': 'garden onion',
            'onions': 'garden onion', 
            'grilled onions': 'garden onion',
            'grilled onion': 'garden onion',
            'grilled pepper': 'green bell pepper',
            'grilled peppers': 'green bell pepper',
            'steak': 'beef',
            'meat': 'beef',  # Generic meat defaults to beef
            'hash browns': 'potato',
            'eggs': 'chicken egg',
            'bacon': 'pork',
            'shrimp': 'shrimp',
            'seafood': 'fish',
            'lettuce': 'lettuce',
            'avocado': 'avocado',
            'spicy ranch': 'ranch dressing',
            'pico': 'tomato',
            'coleslaw': 'cabbage',
            'mole': 'chili pepper',
            'vegetarian': '',  # Skip this generic term
            'drink': '',  # Skip beverage terms
            'fried': '',  # Skip cooking method
        }
        
        # Check for exact matches first
        if clean in ingredient_mappings:
            return ingredient_mappings[clean]
        
        # Remove common descriptive words
        descriptive_words = [
            'fresh', 'dried', 'chopped', 'diced', 'sliced', 'minced',
            'grilled', 'roasted', 'sautéed', 'cooked', 'raw',
            'organic', 'free-range', 'grass-fed', 'wild-caught',
            'extra', 'light', 'heavy', 'thick', 'thin',
            'hot', 'mild', 'medium', 'spicy', 'sweet',
            'large', 'small', 'baby', 'whole', 'ground',
            'shredded', 'grated', 'crumbled', 'melted'
        ]
        
        words = clean.split()
        filtered_words = [word for word in words if word not in descriptive_words]
        
        if filtered_words:
            clean = ' '.join(filtered_words)
        
        # Handle compound ingredient names - take the main ingredient
        if 'and' in clean:
            # Take the first ingredient before 'and'
            clean = clean.split(' and ')[0].strip()
        
        if 'with' in clean:
            # Take the first ingredient before 'with'
            clean = clean.split(' with ')[0].strip()
        
        # Remove plurals for better matching
        if clean.endswith('s') and len(clean) > 3:
            singular = clean[:-1]
            # Only remove 's' if it creates a valid word
            if singular not in ['gas', 'glas', 'thi', 'wa']:
                clean = singular
        
        return clean.strip()
    
    def _get_alternative_search_terms(self, ingredient: str) -> List[str]:
        """Get alternative search terms for ingredients that might not be found in FooDB"""
        alternatives = []
        
        # Common alternative mappings
        alt_mappings = {
            'garden tomato': ['tomato', 'tomatoes', 'fresh tomato'],
            'garden onion': ['onion', 'onions', 'yellow onion', 'white onion'],
            'green bell pepper': ['bell pepper', 'pepper', 'sweet pepper', 'capsicum'],
            'coriander': ['cilantro', 'coriander leaf', 'chinese parsley'],
            'beef': ['ground beef', 'steak', 'beef meat', 'cattle meat'],
            'pork': ['pork meat', 'pig meat'],
            'chicken': ['chicken meat', 'poultry'],
            'chicken egg': ['egg', 'eggs', 'hen egg'],
            'flour': ['wheat flour', 'all-purpose flour', 'wheat'],
            'cheese': ['cheddar cheese', 'processed cheese', 'milk cheese'],
            'rice': ['white rice', 'cooked rice', 'grain rice'],
            'beans': ['kidney beans', 'black beans', 'common beans'],
            'corn': ['sweet corn', 'maize', 'corn kernel'],
            'potato': ['white potato', 'russet potato'],
            'ranch dressing': ['ranch', 'salad dressing'],
            'chili pepper': ['chili', 'hot pepper', 'capsicum'],
            'shrimp': ['prawns', 'crustacean'],
            'fish': ['seafood', 'fish fillet'],
            'cabbage': ['white cabbage', 'green cabbage'],
            'avocado': ['avocado fruit'],
            'lettuce': ['iceberg lettuce', 'green lettuce'],
            'garlic': ['garlic clove', 'fresh garlic'],
            'lime': ['lime juice', 'citrus lime'],
            'lemon': ['lemon juice', 'citrus lemon'],
            'cream': ['heavy cream', 'dairy cream'],
            'oil': ['vegetable oil', 'cooking oil'],
            'salt': ['table salt', 'sodium chloride']
        }
        
        # Get alternatives for this specific ingredient
        if ingredient in alt_mappings:
            alternatives.extend(alt_mappings[ingredient])
        
        # Generic fallbacks - try without descriptive words
        words = ingredient.split()
        if len(words) > 1:
            # Try just the main word (usually the last word)
            alternatives.append(words[-1])
            alternatives.append(words[0])
        
        # Try singular/plural variations
        if ingredient.endswith('s') and len(ingredient) > 3:
            alternatives.append(ingredient[:-1])
        elif not ingredient.endswith('s'):
            alternatives.append(ingredient + 's')
        
        # Remove duplicates and empty strings
        alternatives = list(set([alt for alt in alternatives if alt and alt != ingredient]))
        
        return alternatives[:3]  # Limit to 3 alternatives to avoid too many API calls
    
    def _create_flavor_vector(self, profile: MolecularFlavorProfile) -> np.ndarray:
        """Create a numerical vector representation of the flavor profile"""
        # 50-dimensional flavor vector
        vector = np.zeros(50)
        
        # Basic taste intensities (0-5)
        vector[0] = profile.umami_intensity
        vector[1] = profile.saltiness_intensity  
        vector[2] = profile.sweetness_intensity
        vector[3] = profile.bitterness_intensity
        vector[4] = profile.sourness_intensity
        
        # Aromatic intensity (5-9) 
        vector[5] = profile.aromatic_intensity
        vector[6] = profile.texture_score
        
        # Compound counts (7-12)
        vector[7] = len(profile.umami_compounds) / 10.0  # Normalize
        vector[8] = len(profile.salt_compounds) / 5.0
        vector[9] = len(profile.sweet_compounds) / 10.0
        vector[10] = len(profile.bitter_compounds) / 10.0
        vector[11] = len(profile.aromatic_compounds) / 20.0
        
        # Top compound concentrations (12-32)
        all_compounds = []
        for compounds in [profile.umami_compounds, profile.salt_compounds, 
                         profile.sweet_compounds, profile.bitter_compounds,
                         profile.aromatic_compounds]:
            all_compounds.extend(compounds.values())
        
        all_compounds.sort(reverse=True)
        for i, conc in enumerate(all_compounds[:20]):
            if i < 20:
                vector[12 + i] = min(conc / 1000.0, 1.0)  # Normalize
        
        # Flavor balance ratios (32-40)
        total_intensity = sum([profile.umami_intensity, profile.saltiness_intensity,
                              profile.sweetness_intensity, profile.bitterness_intensity,
                              profile.sourness_intensity]) + 0.001  # Avoid division by zero
        
        vector[32] = profile.umami_intensity / total_intensity
        vector[33] = profile.saltiness_intensity / total_intensity
        vector[34] = profile.sweetness_intensity / total_intensity
        vector[35] = profile.bitterness_intensity / total_intensity
        vector[36] = profile.sourness_intensity / total_intensity
        vector[37] = profile.aromatic_intensity / total_intensity
        
        # Molecular complexity metrics (38-42)
        total_compounds = sum([len(profile.umami_compounds), len(profile.salt_compounds),
                              len(profile.sweet_compounds), len(profile.bitter_compounds),
                              len(profile.aromatic_compounds)])
        vector[38] = min(total_compounds / 50.0, 1.0)  # Complexity score
        
        # Dominant taste category (43-49)
        intensities = [profile.umami_intensity, profile.saltiness_intensity,
                      profile.sweetness_intensity, profile.bitterness_intensity,
                      profile.sourness_intensity, profile.aromatic_intensity]
        dominant_idx = np.argmax(intensities)
        vector[43 + dominant_idx] = 1.0  # One-hot encoding of dominant taste
        
        return vector
    
    async def _fetch_molecular_profile(self, item_name: str, item_id: int, ingredients: List[str] = None) -> Optional[MolecularFlavorProfile]:
        """Fetch molecular profile by combining individual ingredient nutritional profiles from USDA"""
        if not self.usda_client:
            self.usda_client = USDAClient()

        async with self.usda_client:
            # Create combined molecular profile
            combined_profile = MolecularFlavorProfile(
                item_id=item_id,
                item_name=item_name
            )
            
            if not ingredients:
                logger.info(f"🔍 No ingredients available for '{item_name}' - cannot create molecular profile")
                return None
            
            logger.info(f"🧬 Creating molecular profile for '{item_name}' from {len(ingredients)} ingredients: {ingredients}")
            
            # Look up each ingredient individually in USDA FoodData Central
            successful_ingredients = 0
            for ingredient in ingredients:
                try:
                    # Clean ingredient name (remove extra text, capitalization)
                    clean_ingredient = self._clean_ingredient_name(ingredient)
                    
                    logger.info(f"🧪 Processing ingredient: '{ingredient}' -> cleaned: '{clean_ingredient}'")
                    
                    # Skip very generic terms that won't be in USDA or empty ingredients
                    skip_terms = [
                        'sauce', 'mixed', 'grilled', 'topped', 'side', 'three', 'with', '', 
                        'oil', 'fried', 'cooked', 'raw', 'fresh', 'dried',
                        'spicy', 'hot', 'mild', 'medium', 'large', 'small', 'extra'
                    ]
                    
                    if clean_ingredient in skip_terms or len(clean_ingredient.strip()) == 0:
                        logger.debug(f"⏭️ Skipping generic/empty ingredient: '{ingredient}' -> '{clean_ingredient}'")
                        continue
                    
                    logger.info(f"🔍 Searching USDA for: '{clean_ingredient}'")
                    
                    # Search for this ingredient in USDA
                    food_data = await self.usda_client.search_food(clean_ingredient)
                    
                    # If not found, try alternative search terms
                    if not food_data:
                        alternative_terms = self._get_alternative_search_terms(clean_ingredient)
                        for alt_term in alternative_terms:
                            food_data = await self.usda_client.search_food(alt_term)
                            if food_data:
                                logger.info(f"🔍 Found alternative match: '{ingredient}' -> '{alt_term}'")
                                break
                    
                    if not food_data:
                        logger.debug(f"🔍 No USDA data found for ingredient '{ingredient}' (cleaned: '{clean_ingredient}')")
                        continue
                    
                    food_id = food_data.get('fdcId')
                    if not food_id:
                        continue
                    
                    # Get nutritional compounds for this ingredient
                    compounds = await self.usda_client.get_food_compounds(str(food_id))
                    
                    if not compounds:
                        logger.debug(f"🧪 No nutritional data found for ingredient '{ingredient}' in USDA")
                        continue
                    
                    logger.info(f"✅ Found {len(compounds)} nutritional values for ingredient '{ingredient}' -> '{clean_ingredient}'")
                    successful_ingredients += 1
                    
                    # Process nutritional data from this ingredient and convert to taste profile
                    for nutrient_data in compounds:
                        nutrient_name = nutrient_data.get('name', '')
                        concentration = float(nutrient_data.get('concentration', 0))
                        
                        if concentration <= 0:
                            continue
                        
                        # Scale concentration by ingredient portion (assume equal portions for simplicity)
                        scaled_concentration = concentration / len(ingredients)
                        
                        # Convert nutritional data to taste categories
                        category, intensity = self._categorize_nutritional_data(nutrient_name, scaled_concentration)
                        
                        if category == 'umami':
                            if nutrient_name in combined_profile.umami_compounds:
                                combined_profile.umami_compounds[nutrient_name] += scaled_concentration
                            else:
                                combined_profile.umami_compounds[nutrient_name] = scaled_concentration
                            combined_profile.umami_intensity += intensity
                        elif category == 'salty':
                            if nutrient_name in combined_profile.salt_compounds:
                                combined_profile.salt_compounds[nutrient_name] += scaled_concentration
                            else:
                                combined_profile.salt_compounds[nutrient_name] = scaled_concentration
                            combined_profile.saltiness_intensity += intensity
                        elif category == 'sweet':
                            if nutrient_name in combined_profile.sweet_compounds:
                                combined_profile.sweet_compounds[nutrient_name] += scaled_concentration
                            else:
                                combined_profile.sweet_compounds[nutrient_name] = scaled_concentration
                            combined_profile.sweetness_intensity += intensity
                        elif category == 'bitter':
                            if nutrient_name in combined_profile.bitter_compounds:
                                combined_profile.bitter_compounds[nutrient_name] += scaled_concentration
                            else:
                                combined_profile.bitter_compounds[nutrient_name] = scaled_concentration
                            combined_profile.bitterness_intensity += intensity
                        elif category == 'aromatic':
                            if nutrient_name in combined_profile.aromatic_compounds:
                                combined_profile.aromatic_compounds[nutrient_name] += scaled_concentration
                            else:
                                combined_profile.aromatic_compounds[nutrient_name] = scaled_concentration
                            combined_profile.aromatic_intensity += intensity
                    
                except Exception as e:
                    logger.error(f"❌ Error processing ingredient '{ingredient}': {e}")
                    continue
            
            if successful_ingredients == 0:
                logger.info(f"🔍 No USDA data found for any ingredients in '{item_name}'")
                return None
            
            # Normalize intensities (0-1 scale)
            combined_profile.umami_intensity = min(combined_profile.umami_intensity, 1.0)
            combined_profile.saltiness_intensity = min(combined_profile.saltiness_intensity, 1.0)
            combined_profile.sweetness_intensity = min(combined_profile.sweetness_intensity, 1.0)
            combined_profile.bitterness_intensity = min(combined_profile.bitterness_intensity, 1.0)
            combined_profile.sourness_intensity = min(combined_profile.sourness_intensity, 1.0)
            combined_profile.aromatic_intensity = min(combined_profile.aromatic_intensity, 1.0)
            
            # Calculate texture score (based on protein/fat content)
            combined_profile.texture_score = min((len(combined_profile.umami_compounds) + 
                                                combined_profile.umami_intensity) / 10.0, 1.0)
            
            # Create flavor vector
            combined_profile.flavor_vector = self._create_flavor_vector(combined_profile)
            
            total_compounds = (len(combined_profile.umami_compounds) + len(combined_profile.salt_compounds) + 
                             len(combined_profile.sweet_compounds) + len(combined_profile.bitter_compounds) +
                             len(combined_profile.aromatic_compounds))
            
            logger.info(f"🧬 Molecular profile created for '{item_name}' from {successful_ingredients}/{len(ingredients)} ingredients: "
                       f"Umami:{combined_profile.umami_intensity:.2f}, Salt:{combined_profile.saltiness_intensity:.2f}, "
                       f"Sweet:{combined_profile.sweetness_intensity:.2f}, Aromatic:{combined_profile.aromatic_intensity:.2f}, "
                       f"Total nutrients:{total_compounds}")
            
            return combined_profile

    async def get_molecular_profile(self, item_id: int, item_name: str, ingredients: List[str] = None) -> Optional[MolecularFlavorProfile]:
        """Get or fetch molecular profile for an item based on its ingredients"""
        
        # Check cache first
        if item_id in self.flavor_profiles:
            profile = self.flavor_profiles[item_id]
            # Check if cache is fresh (less than 30 days old for molecular data)
            if datetime.now() - profile.last_updated < timedelta(days=30):
                return profile
        
        # Fetch from FooDB using individual ingredients
        profile = await self._fetch_molecular_profile(item_name, item_id, ingredients)
        
        if profile:
            self.flavor_profiles[item_id] = profile
            self._save_cache()
        
        return profile
    
    def get_item_profile(self, item_id: int) -> Optional[MolecularFlavorProfile]:
        """Get cached molecular profile for an item (sync version for unified ML)"""
        return self.flavor_profiles.get(item_id)
    
    def calculate_molecular_similarity(self, profile1: MolecularFlavorProfile, 
                                     profile2: MolecularFlavorProfile) -> float:
        """Calculate similarity between two molecular profiles"""
        
        if profile1.flavor_vector is None or profile2.flavor_vector is None:
            return 0.0
        
        # Cosine similarity between flavor vectors
        dot_product = np.dot(profile1.flavor_vector, profile2.flavor_vector)
        norm1 = np.linalg.norm(profile1.flavor_vector)
        norm2 = np.linalg.norm(profile2.flavor_vector)
        
        if norm1 == 0 or norm2 == 0:
            return 0.0
        
        return float(dot_product / (norm1 * norm2))
    
    def calculate_taste_compatibility(self, user_taste_prefs: Dict, 
                                    profile: MolecularFlavorProfile) -> float:
        """Calculate how compatible a molecular profile is with user taste preferences"""
        
        if not user_taste_prefs:
            return 0.5  # Neutral for new users
        
        # User preferences for each taste category
        umami_pref = user_taste_prefs.get('umami_preference', 0.5)
        salt_pref = user_taste_prefs.get('salt_preference', 0.5)
        sweet_pref = user_taste_prefs.get('sweet_preference', 0.5)
        bitter_pref = user_taste_prefs.get('bitter_preference', 0.5)
        aromatic_pref = user_taste_prefs.get('aromatic_preference', 0.5)
        
        # Calculate match score for each taste dimension
        umami_match = 1.0 - abs(umami_pref - profile.umami_intensity)
        salt_match = 1.0 - abs(salt_pref - profile.saltiness_intensity)
        sweet_match = 1.0 - abs(sweet_pref - profile.sweetness_intensity)
        bitter_match = 1.0 - abs(bitter_pref - profile.bitterness_intensity)
        aromatic_match = 1.0 - abs(aromatic_pref - profile.aromatic_intensity)
        
        # Weighted average (umami and aromatic are more important for complex taste)
        compatibility = (
            umami_match * 0.25 +
            salt_match * 0.20 +
            sweet_match * 0.15 +
            bitter_match * 0.15 +
            aromatic_match * 0.25
        )
        
        return float(compatibility)
    
    async def get_molecular_recommendations(self, user_id: str, context: Dict = None,
                                          top_k: int = 10, exclude_items: List[int] = None,
                                          menu_items: List[Dict] = None) -> List[Dict]:
        """Get recommendations based on molecular flavor profiles"""
        
        if exclude_items is None:
            exclude_items = []
        if context is None:
            context = {}
        if menu_items is None:
            # Import here to avoid circular imports
            from .supabase_menu_loader import supabase_menu_loader
            menu_items = supabase_menu_loader.get_menu_items()
        
        user_taste_prefs = self.user_taste_profiles.get(user_id, {})
        recommendations = []
        
        # Process items in batches to manage API rate limits
        batch_size = 5  # Increased batch size for faster processing
        for i in range(0, len(menu_items), batch_size):
            batch = menu_items[i:i + batch_size]
            batch_tasks = []
            
            for item in batch:
                item_id = item['item_id']
                
                if item_id in exclude_items:
                    continue
                
                # Parse ingredients from JSON string if needed
                ingredients = item.get('ingredients', [])
                if isinstance(ingredients, str):
                    try:
                        import json
                        ingredients = json.loads(ingredients)
                    except (json.JSONDecodeError, TypeError):
                        logger.warning(f"⚠️ Could not parse ingredients for {item['name']}: {ingredients}")
                        ingredients = []
                
                # Get molecular profile (may trigger FooDB API call)
                task = self.get_molecular_profile(item_id, item['name'], ingredients)
                batch_tasks.append((item, task))
            
            # Wait for batch to complete
            for item, task in batch_tasks:
                try:
                    profile = await task
                    
                    if profile:
                        # Calculate molecular compatibility score
                        compatibility = self.calculate_taste_compatibility(user_taste_prefs, profile)
                        
                        recommendations.append({
                            'item_id': item['item_id'],
                            'name': item['name'],
                            'price': item['price'],
                            'score': float(compatibility),
                            'molecular_profile': True,
                            'umami_intensity': float(profile.umami_intensity),
                            'saltiness_intensity': float(profile.saltiness_intensity),
                            'sweetness_intensity': float(profile.sweetness_intensity),
                            'bitterness_intensity': float(profile.bitterness_intensity),
                            'aromatic_intensity': float(profile.aromatic_intensity),
                            'flavor_complexity': len(profile.umami_compounds) + len(profile.aromatic_compounds),
                            'dominant_compounds': {
                                'umami': list(profile.umami_compounds.keys())[:3],
                                'aromatic': list(profile.aromatic_compounds.keys())[:3]
                            }
                        })
                    else:
                        # Fallback for items without molecular data
                        recommendations.append({
                            'item_id': item['item_id'],
                            'name': item['name'],
                            'price': item['price'],
                            'score': 0.5,  # Neutral score
                            'molecular_profile': False,
                            'umami_intensity': 0.0,
                            'saltiness_intensity': 0.0,
                            'sweetness_intensity': 0.0,
                            'bitterness_intensity': 0.0,
                            'aromatic_intensity': 0.0,
                            'flavor_complexity': 0,
                            'dominant_compounds': {}
                        })
                        
                except Exception as e:
                    logger.error(f"Error processing molecular profile for item {item['item_id']}: {e}")
                    # Add fallback recommendation
                    recommendations.append({
                        'item_id': item['item_id'],
                        'name': item['name'],
                        'price': item['price'],
                        'score': 0.5,
                        'molecular_profile': False,
                        'error': str(e)
                    })
            
            # Delay between batches to respect FooDB API limits (reduced for speed)
            if i + batch_size < len(menu_items):
                await asyncio.sleep(0.5)  # Reduced delay for faster processing
        
        # Sort by molecular compatibility score and return top_k
        recommendations.sort(key=lambda x: x['score'], reverse=True)
        top_recommendations = recommendations[:top_k]
        
        logger.info(f"🧬 Generated {len(top_recommendations)} molecular flavor recommendations for user {user_id}")
        return top_recommendations
    
    def update_user_taste_preferences(self, user_id: str, feedback: Dict):
        """Update user taste preferences based on molecular feedback"""
        if user_id not in self.user_taste_profiles:
            self.user_taste_profiles[user_id] = {
                'umami_preference': 0.5,
                'salt_preference': 0.5,
                'sweet_preference': 0.5,
                'bitter_preference': 0.5,
                'aromatic_preference': 0.5,
                'complexity_preference': 0.5
            }
        
        profile = self.user_taste_profiles[user_id]
        item_id = feedback.get('item_id')
        liked = feedback.get('liked', False)
        
        if item_id in self.flavor_profiles:
            molecular_profile = self.flavor_profiles[item_id]
            
            # Learning rate
            lr = 0.1 if liked else -0.05
            
            # Update taste preferences based on molecular profile
            profile['umami_preference'] += lr * molecular_profile.umami_intensity
            profile['salt_preference'] += lr * molecular_profile.saltiness_intensity
            profile['sweet_preference'] += lr * molecular_profile.sweetness_intensity
            profile['bitter_preference'] += lr * molecular_profile.bitterness_intensity
            profile['aromatic_preference'] += lr * molecular_profile.aromatic_intensity
            
            # Update complexity preference
            complexity = len(molecular_profile.aromatic_compounds) / 20.0
            profile['complexity_preference'] += lr * complexity
            
            # Clamp values between 0 and 1
            for key in profile:
                profile[key] = max(0.0, min(1.0, profile[key]))
            
            logger.info(f"🧬 Updated molecular taste preferences for {user_id}: "
                       f"Umami:{profile['umami_preference']:.2f}, "
                       f"Aromatic:{profile['aromatic_preference']:.2f}")
    
    def get_system_stats(self) -> Dict:
        """Get molecular ML system statistics"""
        profiles_with_molecular_data = sum(1 for p in self.flavor_profiles.values() 
                                         if p.flavor_vector is not None)
        
        return {
            'total_molecular_profiles': len(self.flavor_profiles),
            'profiles_with_molecular_data': profiles_with_molecular_data,
            'compound_categories': len(self.compound_categories),
            'total_known_compounds': sum(len(cat) for cat in self.compound_categories.values()),
            'users_with_taste_prefs': len(self.user_taste_profiles),
            'cache_directory': self.cache_dir
        }

# Global instance
molecular_flavor_ml = MolecularFlavorML() 