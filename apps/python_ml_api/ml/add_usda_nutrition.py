import requests
import pandas as pd
import time
import logging
from pathlib import Path

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# USDA API Configuration
USDA_API_KEY = "qhPwCcaguwSkZt6ATmdn4k99gcg54dG16KsCk3ef"
USDA_API_URL = "https://api.nal.usda.gov/fdc/v1/foods/search"
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

# Correct USDA Nutrient IDs
NUTRITIONAL_CORE_IDS = {
    'Energy': 1008,  # Energy in KCAL
    'Protein': 1003, 
    'Fat': 1004,     # Total lipid (fat)
    'Carbohydrates': 1005,  # Carbohydrate, by difference
    'Fiber': 1079,   # Fiber, total dietary
    'Sodium': 1093,  # Sodium, Na
    'Water': 1051    # Water
}

def get_usda_data(session, ingredient: str) -> dict:
    """Queries the USDA API for nutritional data of a given ingredient."""
    if not USDA_API_KEY:
        logging.warning("USDA_API_KEY not set. Skipping nutritional data fetch.")
        return {}
    
    # Pass API key as query parameter
    params = {'api_key': USDA_API_KEY}
    json_data = {'query': ingredient, 'pageSize': 1, 'dataType': ["SR Legacy", "Foundation"]}
    
    try:
        response = session.post(USDA_API_URL, params=params, json=json_data, headers=HEADERS, timeout=15)
        response.raise_for_status()
        data = response.json()
        if data.get('foods'):
            nutrients = data['foods'][0].get('foodNutrients', [])
            return {
                name: nutrient.get('value', 0)
                for name, nutrient_id in NUTRITIONAL_CORE_IDS.items()
                for nutrient in nutrients if nutrient.get('nutrientId') == nutrient_id
            }
    except requests.RequestException as e:
        logging.error(f"USDA API request failed for '{ingredient}': {e}")
    return {}

def main():
    """Add USDA nutritional data to existing food_science_db.csv"""
    
    # File paths
    input_file = Path(__file__).parent / "food_science_db.csv"
    backup_file = Path(__file__).parent / "food_science_db_backup.csv"
    output_file = input_file  # We'll overwrite the original
    
    if not input_file.exists():
        logging.error(f"Input file not found: {input_file}")
        return
    
    # Load existing data
    logging.info(f"Loading existing data from {input_file}")
    df = pd.read_csv(input_file)
    logging.info(f"Loaded {len(df)} ingredients with {len(df.columns)} columns")
    
    # Create backup
    df.to_csv(backup_file, index=False)
    logging.info(f"Created backup at {backup_file}")
    
    # Initialize nutrition columns with zeros
    for nutrient_name in NUTRITIONAL_CORE_IDS.keys():
        if nutrient_name not in df.columns:
            df[nutrient_name] = 0.0
    
    # Process each ingredient
    logging.info("Fetching USDA nutritional data...")
    
    with requests.Session() as session:
        for index, row in df.iterrows():
            ingredient = row['ingredient']
            logging.info(f"Processing ({index+1}/{len(df)}): {ingredient}")
            
            # Get USDA data
            usda_data = get_usda_data(session, ingredient)
            
            # Update the dataframe
            for nutrient_name, value in usda_data.items():
                df.at[index, nutrient_name] = value
            
            # Be polite to the API
            time.sleep(1.1)
            
            # Save progress every 50 ingredients
            if (index + 1) % 50 == 0:
                df.to_csv(output_file, index=False)
                logging.info(f"💾 Saved progress: {index+1}/{len(df)} ingredients processed")
    
    # Final save
    df.to_csv(output_file, index=False)
    logging.info(f"✅ Successfully updated {output_file}")
    logging.info(f"📊 Final database: {len(df)} rows and {len(df.columns)} columns")
    logging.info(f"🧬 Nutritional columns added: {list(NUTRITIONAL_CORE_IDS.keys())}")
    
    # Show sample of updated data
    logging.info("Sample of updated data:")
    print(df[['ingredient'] + list(NUTRITIONAL_CORE_IDS.keys())].head())

if __name__ == '__main__':
    main() 