import requests
import os
import time
import logging
import pandas as pd
import json
import psutil
import gc
from pathlib import Path

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

def log_memory_usage(step_name: str = ""):
    """Log current memory usage to help monitor the script."""
    process = psutil.Process()
    memory_info = process.memory_info()
    memory_mb = memory_info.rss / 1024 / 1024
    logging.info(f"🧠 Memory usage {step_name}: {memory_mb:.1f} MB")
    return memory_mb

# --- API and Data Configuration ---
USDA_API_KEY = "qhPwCcaguwSkZt6ATmdn4k99gcg54dG16KsCk3ef" # Your provided API key
USDA_API_URL = "https://api.nal.usda.gov/fdc/v1/foods/search"
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

# --- Local Foodb Data Configuration ---
FOODB_DATA_DIR = Path(__file__).parent / "foodb_data" / "foodb_2020_04_07_json"
NUTRITIONAL_CORE_IDS = {
    'Energy': 1008,  # Energy in KCAL (there's also 1062 for kJ)
    'Protein': 1003, 
    'Fat': 1004,     # Total lipid (fat)
    'Carbohydrates': 1005,  # Carbohydrate, by difference
    'Fiber': 1079,   # Fiber, total dietary
    'Sodium': 1093,  # Sodium, Na
    'Water': 1051    # Water
    # Note: Sugars not consistently available, removed for now
}

def load_jsonl(file_path: Path) -> list:
    """Loads a JSONL file, where each line is a JSON object."""
    records = []
    with open(file_path, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line.endswith(','): line = line[:-1]
            if line in ('[', ']'): continue
            if line:
                records.append(json.loads(line))
    return records

def load_jsonl_streaming(file_path: Path, max_records: int = None):
    """Generator that yields JSON objects one at a time to avoid memory issues."""
    count = 0
    with open(file_path, 'r', encoding='utf-8') as f:
        for line in f:
            if max_records and count >= max_records:
                break
            line = line.strip()
            if line.endswith(','): 
                line = line[:-1]
            if line in ('[', ']'): 
                continue
            if line:
                try:
                    yield json.loads(line)
                    count += 1
                except json.JSONDecodeError:
                    continue

def get_usda_data(session, ingredient: str) -> dict:
    """Queries the USDA API for nutritional data of a given ingredient."""
    if not USDA_API_KEY:
        logging.warning("USDA_API_KEY not set. Skipping nutritional data fetch.")
        return {}
    
    # Fix: Pass API key as query parameter, not in JSON body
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

def build_foodb_mappings():
    """Loads essential Foodb data with memory-efficient streaming."""
    logging.info("Building Foodb data mappings with memory optimization...")
    log_memory_usage("before FooDB loading")
    
    try:
        # Load smaller files normally
        logging.info("Loading foods...")
        foods = load_jsonl(FOODB_DATA_DIR / 'Food.json')
        log_memory_usage("after loading foods")
        
        logging.info("Loading flavors...")
        flavors = load_jsonl(FOODB_DATA_DIR / 'Flavor.json')
        
        logging.info("Loading compounds-flavors mapping...")
        compounds_flavors = load_jsonl(FOODB_DATA_DIR / 'CompoundsFlavor.json')
        log_memory_usage("after loading small files")

        # Create essential lookups
        food_name_to_id = {food['name'].lower(): food['id'] for food in foods}
        logging.info(f"Loaded {len(food_name_to_id)} food name mappings")
        
        # Stream the massive Content.json file to build food->compound mapping
        logging.info("Streaming Content.json (this may take a moment)...")
        food_id_to_compound_ids = {}
        content_count = 0
        
        for content in load_jsonl_streaming(FOODB_DATA_DIR / 'Content.json'):
            if content.get('source_type') == 'Compound':
                food_id = content.get('food_id')
                source_id = content.get('source_id')
                if food_id and source_id:
                    food_id_to_compound_ids.setdefault(food_id, []).append(source_id)
            
            content_count += 1
            if content_count % 100000 == 0:  # Progress indicator
                logging.info(f"Processed {content_count} content records...")
                log_memory_usage(f"after {content_count} content records")
        
        logging.info(f"Processed {content_count} total content records")
        logging.info(f"Built compound mappings for {len(food_id_to_compound_ids)} foods")

        # Build compound->flavor mapping
        compound_id_to_flavor_ids = {}
        for cf in compounds_flavors:
            compound_id_to_flavor_ids.setdefault(cf['compound_id'], []).append(cf['flavor_id'])
            
        flavor_id_to_info = {f['id']: {'name': f['name'], 'group': f['flavor_group']} for f in flavors}
        
        # Clear large objects to free memory
        del foods
        del flavors  
        del compounds_flavors
        gc.collect()  # Force garbage collection
        
        log_memory_usage("after cleanup")
        logging.info("Foodb mappings built successfully with memory optimization.")
        logging.info(f"Memory usage: {len(food_name_to_id)} foods, {len(food_id_to_compound_ids)} food-compound mappings")
        
        return food_name_to_id, food_id_to_compound_ids, compound_id_to_flavor_ids, flavor_id_to_info
        
    except FileNotFoundError as e:
        logging.error(f"Failed to load Foodb data file: {e}. Please run the download script first.")
        return None, None, None, None
    except Exception as e:
        logging.error(f"An error occurred while building Foodb mappings: {e}")
        return None, None, None, None

def get_foodb_flavor_profile(ingredient: str, mappings) -> dict:
    """Gets the aggregated flavor profile for an ingredient using the pre-built mappings."""
    food_name_to_id, food_id_to_compound_ids, compound_id_to_flavor_ids, flavor_id_to_info = mappings
    
    flavor_profile = {}
    ingredient_key = ingredient.lower()
    
    food_id = food_name_to_id.get(ingredient_key)
    if not food_id:
        return {}

    compound_ids = food_id_to_compound_ids.get(food_id, [])
    for comp_id in compound_ids:
        flavor_ids = compound_id_to_flavor_ids.get(comp_id, [])
        for flav_id in flavor_ids:
            flavor = flavor_id_to_info.get(flav_id)
            if flavor:
                # Fix: Handle None values for group field
                group = flavor.get('group')
                if group:  # Only process if group is not None
                    group = group.lower().replace(' ', '_')
                    flavor_profile[group] = flavor_profile.get(group, 0) + 1
                
    return flavor_profile

def main():
    """Main function to build the hybrid molecular database."""
    log_memory_usage("script start")
    
    input_file = Path(__file__).parent / "master_ingredient_list.txt"
    output_file = Path(__file__).parent / "food_science_db.csv"
    temp_file = output_file.with_suffix('.temp.csv')
    
    if not input_file.exists():
        logging.error(f"Master ingredient list not found at {input_file}.")
        return

    # 1. Build mappings from local Foodb data
    logging.info("Step 1: Building FooDB mappings...")
    mappings = build_foodb_mappings()
    if not all(mappings):
        logging.error("Could not proceed due to failure in building Foodb mappings.")
        return
    
    log_memory_usage("after FooDB mappings")
        
    # 2. Load ingredients list
    with open(input_file, 'r', encoding='utf-8') as f:
        ingredients = [line.strip() for line in f if line.strip()]
    
    # 3. Check for existing progress (RESUME FUNCTIONALITY)
    processed_ingredients = set()
    all_data = []
    
    if temp_file.exists():
        logging.info(f"Found existing temp file: {temp_file}")
        try:
            existing_df = pd.read_csv(temp_file)
            processed_ingredients = set(existing_df['ingredient'].tolist())
            all_data = existing_df.to_dict('records')
            logging.info(f"🔄 RESUMING: Found {len(processed_ingredients)} already processed ingredients")
        except Exception as e:
            logging.warning(f"Could not read temp file: {e}. Starting fresh.")
            processed_ingredients = set()
            all_data = []
    
    # Filter out already processed ingredients
    remaining_ingredients = [ing for ing in ingredients if ing not in processed_ingredients]
    logging.info(f"Step 2: Processing {len(remaining_ingredients)} remaining ingredients (out of {len(ingredients)} total)...")

    # 4. Process ingredients in batches to manage memory
    batch_size = 50  # Process 50 ingredients at a time
    
    with requests.Session() as session:
        for batch_start in range(0, len(remaining_ingredients), batch_size):
            batch_end = min(batch_start + batch_size, len(remaining_ingredients))
            batch_ingredients = remaining_ingredients[batch_start:batch_end]
            
            logging.info(f"Processing batch {batch_start//batch_size + 1}/{(len(remaining_ingredients)-1)//batch_size + 1} "
                        f"(ingredients {batch_start+1}-{batch_end} of remaining)")
            
            batch_data = []
            for i, ingredient in enumerate(batch_ingredients):
                global_index = len(processed_ingredients) + batch_start + i + 1
                logging.info(f"--- Processing ({global_index}/{len(ingredients)}): {ingredient} ---")
                
                try:
                    # Get Nutritional Core from USDA API
                    usda_data = get_usda_data(session, ingredient)
                    
                    # Get rich flavor fingerprint from local Foodb data
                    foodb_data = get_foodb_flavor_profile(ingredient, mappings)
                    
                    # Combine and structure the data
                    row = {'ingredient': ingredient}
                    row.update(usda_data)
                    row.update(foodb_data)
                    
                    batch_data.append(row)
                    time.sleep(1.1)  # Be a polite API user
                    
                except Exception as e:
                    logging.error(f"Error processing ingredient '{ingredient}': {e}")
                    # Add a minimal row to keep the process going
                    batch_data.append({'ingredient': ingredient})
                    continue
            
            # Add batch to main data
            all_data.extend(batch_data)
            
            # Log progress and memory usage
            log_memory_usage(f"after batch {batch_start//batch_size + 1}")
            logging.info(f"Batch complete. Total processed: {len(all_data)} ingredients")
            
            # Save intermediate results after every batch (more frequent saves)
            temp_df = pd.DataFrame(all_data).fillna(0)
            temp_df.to_csv(temp_file, index=False)
            logging.info(f"💾 Saved intermediate results to {temp_file}")
            del temp_df  # Free memory
            gc.collect()

    # 5. Create and save the final DataFrame
    logging.info("Step 3: Creating final database...")
    log_memory_usage("before final DataFrame creation")
    df = pd.DataFrame(all_data).fillna(0)  # Fill missing values with 0
    df.to_csv(output_file, index=False)
    
    # Clean up any temporary files
    if temp_file.exists():
        temp_file.unlink()
        logging.info(f"🗑️ Cleaned up temporary file: {temp_file}")
    
    log_memory_usage("final")
    logging.info(f"✅ Successfully built and saved molecular database to {output_file}")
    logging.info(f"📊 Database has {len(df)} rows and {len(df.columns)} columns (features)")
    logging.info(f"🧬 Unique flavor features found: {[col for col in df.columns if col not in ['ingredient'] + list(NUTRITIONAL_CORE_IDS.keys())]}")


if __name__ == '__main__':
    main() 