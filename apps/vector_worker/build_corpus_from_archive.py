"""
This script builds a text corpus for Word2Vec training from the
downloaded and decompressed 'allrecipes-recipes.json' file.
"""
import json
import logging
from pathlib import Path
import re

# --- Configuration ---
# Path to the decompressed allrecipes JSON file
ARCHIVE_JSON_PATH = Path(__file__).resolve().parent.parent.parent / "downloads" / "allrecipes-recipes.json"
# Output path for the training corpus
CORPUS_OUTPUT_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "training_corpus.txt"

# --- Logging Setup ---
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

def clean_text(text: str) -> str:
    """
    Cleans and normalizes a string of text.
    - Converts to lowercase
    - Removes punctuation and numbers
    - Removes excess whitespace
    """
    if not text or not isinstance(text, str):
        return ""
    text = text.lower()
    text = re.sub(r'[^a-z\s]', '', text)  # Keep only letters and spaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def main():
    """
    Reads the allrecipes-recipes.json file line by line, extracts relevant text,
    cleans it, and writes it to the corpus file.
    Each line in the source file is a separate JSON object.
    """
    if not ARCHIVE_JSON_PATH.exists():
        logging.error(f"FATAL: Archive JSON file not found at: {ARCHIVE_JSON_PATH}")
        logging.error("Please ensure the allrecipes-recipes.json file is downloaded and decompressed in the /downloads directory.")
        return

    logging.info(f"Starting corpus build from {ARCHIVE_JSON_PATH}...")
    
    count = 0
    with open(ARCHIVE_JSON_PATH, 'r', encoding='utf-8') as f_in, open(CORPUS_OUTPUT_PATH, 'w', encoding='utf-8') as f_out:
        for line in f_in:
            try:
                recipe = json.loads(line)
                
                # Extract relevant text fields
                title = recipe.get('title')
                description = recipe.get('description')
                ingredients = recipe.get('ingredients') # This is already a list of strings
                
                # --- Create sentences from the data ---
                
                # 1. The title
                clean_title = clean_text(title)
                if clean_title:
                    f_out.write(clean_title + '\n')
                
                # 2. The description
                clean_description = clean_text(description)
                if clean_description:
                    f_out.write(clean_description + '\n')
                
                # 3. The ingredients list as a single "sentence"
                if ingredients and isinstance(ingredients, list):
                    # First, clean each ingredient individually
                    cleaned_ingredients = [clean_text(ing) for ing in ingredients]
                    # Join them into a single line
                    ingredient_sentence = " ".join(filter(None, cleaned_ingredients))
                    if ingredient_sentence:
                        f_out.write(ingredient_sentence + '\n')

                count += 1
                if count % 10000 == 0:
                    logging.info(f"Processed {count} recipes...")

            except json.JSONDecodeError:
                logging.warning(f"Skipping line due to JSON decode error.")
                continue
            except Exception as e:
                logging.warning(f"Skipping recipe due to unexpected error: {e}")
                continue

    logging.info(f"--- Corpus Build Complete ---")
    logging.info(f"Processed a total of {count} recipes.")
    logging.info(f"Corpus saved to: {CORPUS_OUTPUT_PATH}")

if __name__ == "__main__":
    main() 