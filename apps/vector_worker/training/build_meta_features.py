import json
import lzma
import os
import re
from collections import Counter
import numpy as np

# --- Configuration ---
INPUT_FILE = "data/temp_data/epicurious-recipes.json.xz"
MODEL_OUTPUT_PATH = "apps/vector_worker/models/meta_features.json"
META_DIM = 16 # Must match the dimension in embedding_utils.py

def clean_ingredient_for_counting(ingredient: str) -> str:
    """
    A consistent cleaning function to match how ingredients are
    processed for the Word2Vec model. This ensures our lookup keys
    will match.
    - Converts to lowercase
    - Removes all characters except letters and spaces
    - Replaces spaces with underscores to create single tokens
    """
    ingredient = ingredient.lower()
    ingredient = re.sub(r'[^a-z\\s]', '', ingredient)
    ingredient = re.sub(r'\\s+', '_', ingredient.strip())
    return ingredient

def build_meta_vectors():
    """
    Analyzes the recipe dataset to create meta-feature vectors for ingredients.
    Currently, this only computes a normalized popularity score.
    """
    if not os.path.exists(INPUT_FILE):
        print(f"Error: Input file not found at {INPUT_FILE}.")
        return

    print("Analyzing ingredient popularity from recipe dataset...")
    ingredient_counts = Counter()
    total_recipes = 0

    with lzma.open(INPUT_FILE, 'rt', encoding='utf-8') as infile:
        for line in infile:
            try:
                data = json.loads(line)
                ingredients = data.get('ingredients', [])
                # Use a set to count each ingredient only once per recipe
                unique_ingredients_in_recipe = {clean_ingredient_for_counting(ing) for ing in ingredients if ing}
                ingredient_counts.update(unique_ingredients_in_recipe)
                total_recipes += 1
            except (json.JSONDecodeError, TypeError):
                continue

    print(f"Found {len(ingredient_counts)} unique ingredients across {total_recipes} recipes.")

    # --- Feature Engineering ---
    meta_vectors = {}
    if not ingredient_counts:
        print("No ingredients found to process.")
        return
        
    # Get the count of the most common ingredient for normalization
    max_count = ingredient_counts.most_common(1)[0][1]

    for ingredient, count in ingredient_counts.items():
        # Feature 1: Popularity (normalized)
        # We use a log scale to prevent extremely common ingredients from
        # dominating the feature, then normalize from 0 to 1.
        popularity_score = np.log1p(count) / np.log1p(max_count)

        # Initialize a zero vector for the meta segment
        meta_vector = np.zeros(META_DIM)
        meta_vector[0] = popularity_score  # Set the first dimension

        # In the future, other features would be calculated and set here:
        # meta_vector[1] = calculate_cuisine_affinity(...)
        # meta_vector[2] = calculate_seasonality(...)
        
        meta_vectors[ingredient] = meta_vector.tolist()

    # --- Save the results ---
    output_dir = os.path.dirname(MODEL_OUTPUT_PATH)
    os.makedirs(output_dir, exist_ok=True)
    
    with open(MODEL_OUTPUT_PATH, 'w') as f:
        json.dump(meta_vectors, f, indent=4)

    print(f"Successfully generated and saved meta-feature vectors to {MODEL_OUTPUT_PATH}")

if __name__ == "__main__":
    build_meta_vectors() 