"""
Real Ingredient Processor for Zorgo ML API
Processes actual menu items and creates meaningful ingredient-based embeddings
"""

import json
import numpy as np
from typing import Dict, List, Tuple, Set
from collections import defaultdict
import re

class RealIngredientProcessor:
    def __init__(self):
        self.ingredient_vocabulary = set()
        self.ingredient_to_index = {}
        self.ingredient_categories = {
            # Proteins
            'proteins': {'chicken', 'carne asada', 'steak', 'ground beef', 'chorizo', 'carnitas', 
                        'al pastor', 'suadero', 'shrimp', 'pork', 'beef steak', 'shredded steak'},
            
            # Vegetables
            'vegetables': {'lettuce', 'tomatoes', 'onions', 'grilled onions', 'peppers', 'cilantro',
                          'grilled veggies', 'coleslaw', 'corn', 'jalapenos'},
            
            # Dairy
            'dairy': {'cheese', 'melted cheese', 'mixed cheese', 'queso fresco', 'queso', 'sour cream'},
            
            # Grains/Starches
            'grains': {'rice', 'beans', 'black beans', 'refried beans', 'tortilla', 'tortillas',
                      'soft corn tortilla', 'soft flour tortilla', 'corn tortilla', 'hash browns'},
            
            # Sauces/Condiments
            'sauces': {'pico de gallo', 'guacamole', 'salsa verde', 'bbq sauce', 'ranch', 'spicy ranch',
                      'mole sauce', 'nacho cheese', 'consome'},
            
            # Preparation Methods
            'preparation': {'grilled', 'crispy', 'soft', 'three', 'shredded'},
            
            # Extras
            'extras': {'avocado', 'bacon', 'eggs', 'lime', 'chips', 'fries'}
        }
        
    def normalize_ingredient(self, ingredient: str) -> str:
        """Normalize ingredient names for consistency"""
        ingredient = ingredient.lower().strip()
        
        # Remove common prefixes/suffixes
        ingredient = re.sub(r'^(add |extra |side )', '', ingredient)
        ingredient = re.sub(r'(s)$', '', ingredient)  # Remove plural 's'
        
        # Normalize common variations
        normalizations = {
            'carne asada': 'steak',
            'beef steak': 'steak', 
            'ground beef': 'beef',
            'grilled chicken': 'chicken',
            'shredded steak': 'steak',
            'melted cheese': 'cheese',
            'mixed cheese': 'cheese',
            'queso fresco': 'cheese',
            'black beans': 'beans',
            'refried beans': 'beans',
            'grilled onions': 'onions',
            'soft corn tortilla': 'tortilla',
            'soft flour tortilla': 'tortilla',
            'corn tortilla': 'tortilla',
            'pico de gallo': 'pico',
            'salsa verde': 'salsa',
            'spicy ranch': 'ranch',
            'nacho cheese': 'cheese'
        }
        
        return normalizations.get(ingredient, ingredient)
    
    def parse_ingredients_from_json(self, ingredients_json: str) -> List[str]:
        """Parse ingredients from JSON string format"""
        try:
            if isinstance(ingredients_json, str):
                ingredients_list = json.loads(ingredients_json)
            else:
                ingredients_list = ingredients_json
                
            normalized_ingredients = []
            for ingredient in ingredients_list:
                # Split compound ingredients
                parts = re.split(r'[,&]', ingredient.lower())
                for part in parts:
                    normalized = self.normalize_ingredient(part.strip())
                    if normalized and len(normalized) > 1:  # Filter out single characters
                        normalized_ingredients.append(normalized)
                        
            return list(set(normalized_ingredients))  # Remove duplicates
        except:
            return []
    
    def build_vocabulary(self, menu_items: List[Dict]) -> None:
        """Build ingredient vocabulary from menu items"""
        for item in menu_items:
            ingredients = self.parse_ingredients_from_json(item.get('ingredients', '[]'))
            self.ingredient_vocabulary.update(ingredients)
        
        # Create ingredient to index mapping
        self.ingredient_to_index = {ing: idx for idx, ing in enumerate(sorted(self.ingredient_vocabulary))}
        print(f"Built vocabulary with {len(self.ingredient_vocabulary)} unique ingredients")
    
    def get_ingredient_category_vector(self, ingredient: str) -> np.ndarray:
        """Get category-based vector for an ingredient"""
        vector = np.zeros(len(self.ingredient_categories))
        
        for idx, (category, ingredients) in enumerate(self.ingredient_categories.items()):
            if any(ing in ingredient for ing in ingredients):
                vector[idx] = 1.0
                
        return vector
    
    def create_ingredient_embedding(self, ingredient: str) -> np.ndarray:
        """Create meaningful embedding for an ingredient"""
        # Base vector size
        vector_size = 50
        base_vector = np.zeros(vector_size)
        
        # Category-based features (first 7 dimensions)
        category_vector = self.get_ingredient_category_vector(ingredient)
        base_vector[:len(category_vector)] = category_vector
        
        # Add some semantic features based on ingredient properties
        if ingredient in ['chicken', 'steak', 'beef', 'pork', 'shrimp']:
            base_vector[10] = 1.0  # High protein
            base_vector[11] = 0.8  # Savory
            
        if ingredient in ['cheese', 'sour cream', 'queso']:
            base_vector[12] = 1.0  # Creamy
            base_vector[13] = 0.7  # Rich
            
        if ingredient in ['rice', 'beans', 'tortilla']:
            base_vector[14] = 1.0  # Filling/carbs
            base_vector[15] = 0.6  # Mild flavor
            
        if ingredient in ['cilantro', 'onions', 'peppers', 'jalapenos']:
            base_vector[16] = 1.0  # Fresh/aromatic
            base_vector[17] = 0.8  # Flavor enhancer
            
        if ingredient in ['guacamole', 'avocado', 'pico']:
            base_vector[18] = 1.0  # Fresh
            base_vector[19] = 0.9  # Popular
            
        # Add some randomness for uniqueness while keeping semantic meaning
        noise = np.random.normal(0, 0.1, vector_size - 20)
        base_vector[20:] = noise
        
        # Normalize
        norm = np.linalg.norm(base_vector)
        if norm > 0:
            base_vector = base_vector / norm
            
        return base_vector.astype(np.float32)
    
    def create_item_vector(self, item: Dict) -> np.ndarray:
        """Create item vector by combining ingredient embeddings"""
        ingredients = self.parse_ingredients_from_json(item.get('ingredients', '[]'))
        
        if not ingredients:
            return np.random.rand(50).astype(np.float32) * 0.1  # Very small random vector
        
        # Get embeddings for all ingredients
        ingredient_vectors = []
        for ingredient in ingredients:
            embedding = self.create_ingredient_embedding(ingredient)
            ingredient_vectors.append(embedding)
        
        # Average the ingredient vectors
        item_vector = np.mean(ingredient_vectors, axis=0)
        
        # Add item-specific features
        item_name = item.get('name', '').lower()
        
        # Spiciness indicator
        if any(word in item_name for word in ['spicy', 'hot', 'picante', 'jalapeno']):
            item_vector = item_vector * 1.1  # Boost spicy items
            
        # Breakfast indicator  
        if any(word in item_name for word in ['breakfast', 'huevos', 'egg']):
            item_vector[25] = 0.8
            
        # Taco indicator
        if 'taco' in item_name:
            item_vector[26] = 0.9
            
        # Burrito indicator
        if 'burrito' in item_name:
            item_vector[27] = 0.9
            
        # Quesadilla indicator
        if 'quesadilla' in item_name:
            item_vector[28] = 0.9
            
        # Normalize final vector
        norm = np.linalg.norm(item_vector)
        if norm > 0:
            item_vector = item_vector / norm
            
        return item_vector.astype(np.float32)

    def get_item_embedding(self, ingredients: List[str]) -> np.ndarray:
        """Get item embedding from list of ingredients (wrapper for create_item_vector)"""
        # Create a mock item dict for compatibility with create_item_vector
        mock_item = {
            'ingredients': json.dumps(ingredients),
            'name': 'mock_item'
        }
        return self.create_item_vector(mock_item)

# Sample menu items from your database
SAMPLE_MENU_ITEMS = [
    {"item_id": 1, "name": "Carne Asada Taco", "ingredients": '["Carne Asada"]'},
    {"item_id": 2, "name": "Chicken Taco", "ingredients": '["Chicken"]'},
    {"item_id": 285, "name": "California Burrito", "ingredients": '["Rice", "beans", "cheese", "chicken", "grilled onions", "tomatoes", "cilantro"]'},
    {"item_id": 290, "name": "California Quesadilla", "ingredients": '["Chicken", "lettuce", "cheese", "ranch", "bacon", "avocado", "mixed cheese"]'},
    {"item_id": 281, "name": "Breakfast Burrito #2", "ingredients": '["Bacon", "egg", "cheddar", "hash browns", "tortilla"]'},
    {"item_id": 284, "name": "Huevos Rancheros", "ingredients": '["Three eggs", "grilled onions", "tomatoes", "cilantro", "tortillas"]'},
    {"item_id": 291, "name": "Chicken Quesadilla", "ingredients": '["Chicken", "cheese", "grilled onions", "peppers"]'},
    {"item_id": 292, "name": "BBQ Chicken Quesadilla", "ingredients": '["Chicken", "cheese", "grilled onions", "peppers", "BBQ sauce"]'},
    {"item_id": 294, "name": "Shrimp Quesadilla", "ingredients": '["Shrimp", "cheese", "grilled onions", "peppers"]'},
    {"item_id": 295, "name": "Grilled Chicken Bowl", "ingredients": '["Rice", "black beans", "grilled onions", "peppers", "guacamole", "tortilla strips"]'},
    {"item_id": 296, "name": "Grilled Vegetables Bowl", "ingredients": '["Rice", "black beans", "grilled onions", "peppers", "tomatoes", "guacamole"]'},
    {"item_id": 300, "name": "Taco Salad Bowl", "ingredients": '["Rice", "lettuce", "ground beef", "pico de gallo", "cheese", "spicy ranch"]'},
    {"item_id": 310, "name": "Al Pastor Taco", "ingredients": '["Al pastor"]'},
    {"item_id": 311, "name": "Carnitas Taco", "ingredients": '["Carnitas"]'},
    {"item_id": 313, "name": "Chorizo Taco", "ingredients": '["Chorizo"]'},
    {"item_id": 324, "name": "Chicken Enchiladas", "ingredients": '["Three enchiladas, topped with salsa and lettuce, with a side of rice and beans"]'}
]

def generate_real_item_vectors() -> Dict[int, np.ndarray]:
    """Generate real item vectors based on actual ingredients"""
    processor = RealIngredientProcessor()
    processor.build_vocabulary(SAMPLE_MENU_ITEMS)
    
    item_vectors = {}
    for item in SAMPLE_MENU_ITEMS:
        item_id = item['item_id']
        vector = processor.create_item_vector(item)
        item_vectors[item_id] = vector
        
        # Debug: show what ingredients were processed
        ingredients = processor.parse_ingredients_from_json(item['ingredients'])
        print(f"Item {item_id} ({item['name']}): {ingredients}")
    
    print(f"\nGenerated {len(item_vectors)} real item vectors")
    return item_vectors

if __name__ == "__main__":
    # Test the processor
    vectors = generate_real_item_vectors()
    
    # Show similarity between similar items
    from sklearn.metrics.pairwise import cosine_similarity
    
    # Compare Chicken Taco vs Carne Asada Taco
    chicken_taco = vectors[2].reshape(1, -1)
    asada_taco = vectors[1].reshape(1, -1)
    similarity = cosine_similarity(chicken_taco, asada_taco)[0][0]
    print(f"\nSimilarity between Chicken Taco and Carne Asada Taco: {similarity:.3f}")
    
    # Compare California Burrito vs California Quesadilla  
    cal_burrito = vectors[285].reshape(1, -1)
    cal_quesadilla = vectors[290].reshape(1, -1)
    similarity = cosine_similarity(cal_burrito, cal_quesadilla)[0][0]
    print(f"Similarity between California Burrito and California Quesadilla: {similarity:.3f}") 