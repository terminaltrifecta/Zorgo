import json
import re
import os
import lzma

# --- Configuration ---
INPUT_FILE = "data/large_recipe_dataset/recipes-en-201706/epicurious-recipes.json.xz"
OUTPUT_FILE = "data/large_training_corpus.txt"
MIN_INGREDIENTS = 3

def clean_ingredient(ingredient: str) -> str:
    """
    Cleans and standardizes an ingredient string.
    - Converts to lowercase
    - Removes all characters except letters and spaces
    - Replaces spaces with underscores to create single tokens
    """
    ingredient = ingredient.lower()
    ingredient = re.sub(r'[^a-z\s]', '', ingredient)
    ingredient = re.sub(r'\s+', '_', ingredient.strip())
    return ingredient

def build_corpus_from_large_dataset():
    """
    Reads the compressed epicurious JSON data, parses it,
    and builds a new, large training corpus.
    """
    if not os.path.exists(INPUT_FILE):
        print(f"Error: Input file not found at {INPUT_FILE}.")
        print("The download may still be in progress. Please wait and try again.")
        return

    print(f"Reading and decompressing {INPUT_FILE}...")
    
    recipe_count = 0
    with lzma.open(INPUT_FILE, 'rt', encoding='utf-8') as infile, open(OUTPUT_FILE, 'w') as outfile:
        # Assuming the JSON file contains one JSON object per line
        for line in infile:
            try:
                data = json.loads(line)
                
                # Based on file inspection, the key is 'ingredients'
                ingredients = data.get('ingredients', [])

                if len(ingredients) < MIN_INGREDIENTS:
                    continue
                
                cleaned_ingredients = [clean_ingredient(ing) for ing in ingredients if ing]
                cleaned_ingredients = [ing for ing in cleaned_ingredients if ing]

                if cleaned_ingredients:
                    outfile.write(" ".join(cleaned_ingredients) + "\\n")
                    recipe_count += 1

            except (json.JSONDecodeError, TypeError):
                # Skip corrupted lines or lines that aren't dictionaries
                continue
    
    print(f"Successfully processed {recipe_count} recipes.")
    print(f"Large corpus file created at: {OUTPUT_FILE}")

if __name__ == "__main__":
    build_corpus_from_large_dataset() 