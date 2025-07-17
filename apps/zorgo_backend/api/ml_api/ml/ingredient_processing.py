# apps/python_ml_api/ml/ingredient_processing.py

import pandas as pd
import nltk
from nltk.stem import WordNetLemmatizer
from nltk.corpus import stopwords
import re

# --- Download NLTK resources (run once if you haven't) ---
# try:
#     nltk.data.find('corpora/wordnet')
# except nltk.downloader.DownloadError:
#     nltk.download('wordnet')
# try:
#     nltk.data.find('corpora/omw-1.4')
# except nltk.downloader.DownloadError:
#     nltk.download('omw-1.4')
# try:
#     nltk.data.find('corpora/stopwords')
# except nltk.downloader.DownloadError:
#     nltk.download('stopwords')
# --- End NLTK Download ---

lemmatizer = WordNetLemmatizer()
stop_words = set(stopwords.words('english'))

# Add custom stop words relevant to ingredients if needed
custom_stop_words = {'fresh', 'oz', 'g', 'ml', 'cup', 'cups', 'tbsp', 'tsp', 'chopped', 'sliced', 'diced'}
stop_words.update(custom_stop_words)

def standardize_ingredient_name(ingredient_name: str) -> str | None:
    """
    Cleans and standardizes a single ingredient name.
    - Lowercases
    - Removes punctuation and numbers (mostly)
    - Lemmatizes
    - Removes common stop words
    """
    if not ingredient_name or not isinstance(ingredient_name, str):
        return None

    name = ingredient_name.lower()
    name = re.sub(r'\d+', '', name)  # Remove numbers
    name = re.sub(r'[^\w\s-]', '', name)  # Remove punctuation except hyphen
    name = name.strip()

    # Lemmatize (e.g., "tomatoes" -> "tomato")
    # Split by space or hyphen to lemmatize parts of compound ingredients
    words = re.split(r'[\s-]+', name)
    lemmatized_words = [lemmatizer.lemmatize(word) for word in words if word and word not in stop_words]
    
    if not lemmatized_words:
        return None
        
    standardized_name = "_".join(lemmatized_words) # Join with underscore for multi-word ingredients
    
    # Basic synonym handling (expand this significantly)
    synonym_map = {
        "bell_pepper": "capsicum",
        "chilli": "chili",
        "spring_onion": "scallion",
        # Add more based on your data
    }
    return synonym_map.get(standardized_name, standardized_name)


def parse_ingredient_string(ingredients_raw_text: str | None) -> list[str]:
    """
    Parses a raw comma-separated string of ingredients into a list of standardized ingredient names.
    """
    if not ingredients_raw_text or not isinstance(ingredients_raw_text, str):
        return []

    raw_ingredients = ingredients_raw_text.split(',')
    standardized_list = []
    for ing_name in raw_ingredients:
        clean_name = standardize_ingredient_name(ing_name.strip())
        if clean_name: # Only add if it's not None or empty after cleaning
            standardized_list.append(clean_name)
    return list(set(standardized_list)) # Return unique ingredients per item


def process_item_data_for_ml(items_data: list[dict]) -> tuple[pd.DataFrame, list]:
    """
    Processes a list of item dictionaries (e.g., from Supabase) to prepare for ML.
    Each dictionary should have at least 'id' and 'ingredients_raw_text'.

    Returns:
        - A pandas DataFrame with 'item_id' and 'standardized_ingredients_list'.
        - A list of all unique standardized ingredients (vocabulary).
    """
    if not items_data:
        return pd.DataFrame(columns=['item_id', 'standardized_ingredients_list']), []

    processed_items = []
    all_standardized_ingredients = set()

    for item in items_data:
        item_id = item.get('id')
        raw_ingredients = item.get('ingredients_raw_text') # Or your field name

        if not item_id or raw_ingredients is None: # Skip items with missing crucial data
            print(f"Skipping item {item_id or 'Unknown'} due to missing ID or ingredients.")
            continue

        standardized_list = parse_ingredient_string(raw_ingredients)
        
        if standardized_list: # Only include items that have some processable ingredients
            processed_items.append({
                'item_id': item_id,
                'standardized_ingredients_list': standardized_list
            })
            all_standardized_ingredients.update(standardized_list)
        else:
            print(f"Item {item_id} had no processable ingredients from: '{raw_ingredients}'")


    items_df = pd.DataFrame(processed_items)
    vocabulary = sorted(list(all_standardized_ingredients))

    print(f"Processed {len(items_df)} items.")
    print(f"Vocabulary size: {len(vocabulary)} unique ingredients.")
    
    return items_df, vocabulary


if __name__ == '__main__':
    # --- Example Usage (Replace with your actual data loading) ---
    print("Running ingredient processing example...")
    
    # Ensure NLTK resources are available
    try:
        nltk.data.find('corpora/wordnet')
        nltk.data.find('corpora/omw-1.4')
        nltk.data.find('corpora/stopwords')
    except LookupError as e:
        print(f"NLTK resource missing: {e}. Downloading...")
        nltk.download('wordnet', quiet=True)
        nltk.download('omw-1.4', quiet=True)
        nltk.download('stopwords', quiet=True)
        print("NLTK resources downloaded.")


    # Mock data similar to what you might get from Supabase
    mock_supabase_items = [
        {'id': 'item_001', 'name': 'Spaghetti Bolognese', 'ingredients_raw_text': 'Ground beef, Tomato sauce, Onion, Garlic, Spaghetti, Parmesan cheese, Olive oil, fresh basil'},
        {'id': 'item_002', 'name': 'Chicken Salad Sandwich', 'ingredients_raw_text': 'Cooked chicken, Mayonnaise, Celery, Onion, Lettuce, Bread slices, salt, black pepper'},
        {'id': 'item_003', 'name': 'Vegetable Stir-fry', 'ingredients_raw_text': 'Broccoli, Carrots, Bell peppers (red & green), Soy sauce, Ginger, Garlic, Sesame oil, Rice'},
        {'id': 'item_004', 'name': 'Tomato Soup', 'ingredients_raw_text': 'Tomatoes, Vegetable broth, Onion, Garlic, Cream, Basil'},
        {'id': 'item_005', 'name': 'Fruit Salad', 'ingredients_raw_text': 'Strawberries, Blueberries, Kiwi, Banana, Orange juice, 1 cup water'}, # Example with number
        {'id': 'item_006', 'name': 'Empty Dish', 'ingredients_raw_text': ''}, # Example with empty ingredients
        {'id': 'item_007', 'name': 'Just Salt', 'ingredients_raw_text': 'salt'},
        {'id': 'item_008', 'name': 'Spicy Chicken Wings', 'ingredients_raw_text': 'Chicken wings, Hot sauce, Butter, Garlic powder, Chili flakes'},

    ]

    items_ml_df, vocab = process_item_data_for_ml(mock_supabase_items)

    print("\n--- Processed Items DataFrame ---")
    print(items_ml_df.head())

    print("\n--- Sample of Vocabulary (first 20) ---")
    print(vocab[:20])

    print("\n--- Example: Standardized ingredients for item_001 ---")
    if not items_ml_df.empty and 'item_001' in items_ml_df['item_id'].values:
        print(items_ml_df[items_ml_df['item_id'] == 'item_001']['standardized_ingredients_list'].iloc[0])
    else:
        print("item_001 not found or processed DataFrame is empty.")

    print("\n--- Test individual standardization ---")
    print(f"'Ground beef 100g' -> {standardize_ingredient_name('Ground beef 100g')}")
    print(f"'fresh basil leaves' -> {standardize_ingredient_name('fresh basil leaves')}")
    print(f"'Bell peppers (red & green)' -> {standardize_ingredient_name('Bell peppers (red & green)')}")

