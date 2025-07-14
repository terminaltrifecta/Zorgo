# apps/python_ml_api/ml/embedding_generator.py

import pandas as pd
import numpy as np
from gensim.models import Word2Vec, FastText
import os
import pickle # For saving/loading Python objects
from app.core.config import settings # Use centralized settings
from .data_loader import fetch_all_items_with_ingredients, fetch_user_order_history # For main execution
from .ingredient_processing import process_item_data_for_ml # For main execution

# --- Configuration from settings ---
MODELS_DIR = settings.MODELS_BASE_DIR
INGREDIENT_EMBEDDING_MODEL_PATH = settings.INGREDIENT_EMBEDDING_MODEL_PATH
ITEM_VECTORS_PATH = settings.ITEM_VECTORS_PATH
USER_PROFILE_VECTORS_PATH = settings.USER_PROFILE_VECTORS_PATH

# ML Params
VECTOR_SIZE = settings.INGREDIENT_EMBEDDING_VECTOR_SIZE
WINDOW = settings.INGREDIENT_EMBEDDING_WINDOW
MIN_COUNT = settings.INGREDIENT_EMBEDDING_MIN_COUNT
EPOCHS = settings.INGREDIENT_EMBEDDING_EPOCHS
MODEL_TYPE = settings.INGREDIENT_EMBEDDING_MODEL_TYPE


def train_ingredient_embeddings(
    list_of_standardized_ingredient_lists: list[list[str]],
    vector_size: int = VECTOR_SIZE,
    window: int = WINDOW,
    min_count: int = MIN_COUNT,
    epochs: int = EPOCHS,
    model_type: str = MODEL_TYPE,
    save_model: bool = True
) -> Word2Vec | FastText | None:
    """
    Trains Word2Vec or FastText embeddings on the standardized ingredient lists.
    """
    if not list_of_standardized_ingredient_lists:
        print("No ingredient lists provided for training embeddings.")
        return None

    print(f"Training {model_type} ingredient embeddings...")
    print(f"Number of items (sentences): {len(list_of_standardized_ingredient_lists)}")
    print(f"Vector size: {vector_size}, Window: {window}, Min count: {min_count}, Epochs: {epochs}")

    common_params = {
        "sentences": list_of_standardized_ingredient_lists,
        "vector_size": vector_size,
        "window": window,
        "min_count": min_count,
        "workers": os.cpu_count() or 1,
        "sg": 1,  # Use Skip-gram model
        "epochs": epochs
    }

    if model_type.lower() == 'word2vec':
        model = Word2Vec(**common_params)
    elif model_type.lower() == 'fasttext':
        model = FastText(**common_params)
    else:
        print(f"Unsupported model type: {model_type}. Choose 'word2vec' or 'fasttext'.")
        return None

    if save_model:
        # Ensure directory exists
        INGREDIENT_EMBEDDING_MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        model.save(str(INGREDIENT_EMBEDDING_MODEL_PATH))
        print(f"Ingredient embedding model saved to {INGREDIENT_EMBEDDING_MODEL_PATH}")
    
    return model


def load_ingredient_embedding_model(
        model_path: Path = INGREDIENT_EMBEDDING_MODEL_PATH,
        model_type: str = MODEL_TYPE # Added to help decide loading method
    ) -> Word2Vec | FastText | None:
    """Loads a pre-trained Gensim embedding model."""
    if model_path.exists():
        print(f"Loading ingredient embedding model from {model_path}...")
        try:
            if model_type.lower() == 'fasttext':
                 model = FastText.load(str(model_path))
            else: # Default to Word2Vec
                 model = Word2Vec.load(str(model_path))
            print("Model loaded successfully.")
            return model
        except Exception as e:
            print(f"Error loading model {model_path}: {e}")
            return None
    else:
        print(f"Error: Embedding model not found at {model_path}")
        return None


def get_vector_for_ingredient(ingredient: str, model: Word2Vec | FastText, vector_size: int) -> np.ndarray:
    """
    Gets the vector for a single ingredient from the trained model.
    Returns a zero vector if the ingredient is not in the vocabulary (for Word2Vec).
    FastText can generate vectors for OOV words if trained with character n-grams.
    """
    try:
        if ingredient in model.wv:
            return model.wv[ingredient]
        # FastText specific OOV handling (it does this implicitly if char n-grams were used)
        elif isinstance(model, FastText):
             return model.wv[ingredient] # FastText attempts to create vector for OOV
    except KeyError: # Should not happen often with FastText if properly trained
        pass # Fall through to return zero vector
    return np.zeros(vector_size, dtype=np.float32)


def create_item_vector(
    standardized_ingredients_list: list[str],
    ingredient_embedding_model: Word2Vec | FastText
) -> np.ndarray | None:
    """
    Creates an item's vector by averaging the embedding vectors of its ingredients.
    """
    if not standardized_ingredients_list or ingredient_embedding_model is None:
        return None

    vector_size = ingredient_embedding_model.vector_size
    item_vector_sum = np.zeros(vector_size, dtype=np.float32)
    count = 0
    for ingredient in standardized_ingredients_list:
        vec = get_vector_for_ingredient(ingredient, ingredient_embedding_model, vector_size)
        item_vector_sum += vec
        count += 1
    
    if count > 0:
        return item_vector_sum / count
    else:
        # Return zero vector if no valid ingredients or embeddings found
        return np.zeros(vector_size, dtype=np.float32)


def generate_all_item_vectors(
    items_ml_df: pd.DataFrame, # Expected columns: 'item_id', 'standardized_ingredients_list'
    ingredient_embedding_model: Word2Vec | FastText,
    save_vectors: bool = True
) -> dict: # Type hint for dict[str | int, np.ndarray] can be complex with varied item_id types
    """
    Generates and stores vectors for all items.
    """
    if items_ml_df.empty or ingredient_embedding_model is None:
        print("Item data or embedding model is missing. Cannot generate item vectors.")
        return {}

    print("Generating item vectors...")
    item_vectors = {}
    
    for _, row in items_ml_df.iterrows():
        item_id = row['item_id'] # Supabase ID is likely int or str if UUID
        ingredients_list = row['standardized_ingredients_list']
        
        vec = create_item_vector(ingredients_list, ingredient_embedding_model)
        if vec is not None:
            item_vectors[item_id] = vec
    
    if save_vectors:
        ITEM_VECTORS_PATH.parent.mkdir(parents=True, exist_ok=True)
        with open(ITEM_VECTORS_PATH, 'wb') as f:
            pickle.dump(item_vectors, f)
        print(f"Item vectors saved to {ITEM_VECTORS_PATH}")
    
    print(f"Generated {len(item_vectors)} item vectors.")
    return item_vectors


def load_item_vectors(path: Path = ITEM_VECTORS_PATH) -> dict | None:
    """Loads pre-computed item vectors."""
    if path.exists():
        print(f"Loading item vectors from {path}...")
        try:
            with open(path, 'rb') as f:
                item_vectors = pickle.load(f)
            print(f"Loaded {len(item_vectors)} item vectors.")
            return item_vectors
        except Exception as e:
            print(f"Error loading item vectors from {path}: {e}")
            return None
    else:
        print(f"Info: Item vectors file not found at {path}. Will need to be generated.")
        return None


def generate_initial_user_profiles(
    user_order_history_df: pd.DataFrame, # Expected columns: 'user_id', 'item_id'
    all_item_vectors: dict, # item_id -> item_vector
    save_profiles: bool = True
) -> dict: # Type hint for user_id type can vary
    """
    Generates initial user profile vectors by averaging the vectors of items they've ordered.
    Handles the new order structure (user_id directly in the DataFrame).
    """
    if user_order_history_df.empty or not all_item_vectors:
        print("Orders data or item vectors are missing. Cannot generate user profiles.")
        return {}

    print("Generating initial user profile vectors...")
    user_profiles = {}
    
    # Group orders by user_id
    user_item_history = user_order_history_df.groupby('user_id')['item_id'].apply(list).to_dict()

    for user_id, item_ids_ordered in user_item_history.items():
        user_vector_sum = None
        count = 0
        vector_size = 0 # Will be determined by the first valid item vector

        for item_id in item_ids_ordered:
            item_vec = all_item_vectors.get(item_id)
            if item_vec is not None:
                if user_vector_sum is None: # First valid item for this user
                    vector_size = len(item_vec)
                    user_vector_sum = np.zeros(vector_size, dtype=np.float32)
                
                if len(item_vec) == vector_size: # Ensure consistent vector sizes
                    user_vector_sum += item_vec
                    count += 1
                # else:
                    # print(f"Warning: Item vector for {item_id} has mismatched size for user {user_id}")
        
        if count > 0 and user_vector_sum is not None:
            user_profiles[user_id] = user_vector_sum / count
        # else:
            # print(f"User {user_id} had no valid items with vectors in their order history.")

    if save_profiles:
        USER_PROFILE_VECTORS_PATH.parent.mkdir(parents=True, exist_ok=True)
        with open(USER_PROFILE_VECTORS_PATH, 'wb') as f:
            pickle.dump(user_profiles, f)
        print(f"User profile vectors saved to {USER_PROFILE_VECTORS_PATH}")
        
    print(f"Generated {len(user_profiles)} user profiles.")
    return user_profiles


def load_user_profile_vectors(path: Path = USER_PROFILE_VECTORS_PATH) -> dict | None:
    """Loads pre-computed user profile vectors."""
    if path.exists():
        print(f"Loading user profile vectors from {path}...")
        try:
            with open(path, 'rb') as f:
                user_profiles = pickle.load(f)
            print(f"Loaded {len(user_profiles)} user profiles.")
            return user_profiles
        except Exception as e:
            print(f"Error loading user profiles from {path}: {e}")
            return None
    else:
        print(f"Info: User profile vectors file not found at {path}. Will need to be generated.")
        return None

# --- Global cache for ML models/data (used by FastAPI app) ---
# These will be populated by the startup event in main.py
ML_DATA_CACHE = {
    "ingredient_embedding_model": None,
    "item_vectors": None,
    "user_profile_vectors": None, # Initial profiles, will be updated dynamically
    "item_df_for_ml": None, # Store processed items for quick lookup if needed
    "ingredient_vocabulary": None
}

def load_ml_components_into_cache():
    """Loads all necessary ML components into the global cache."""
    print("Attempting to load ML components into cache...")
    
    ML_DATA_CACHE["ingredient_embedding_model"] = load_ingredient_embedding_model()
    ML_DATA_CACHE["item_vectors"] = load_item_vectors()
    ML_DATA_CACHE["user_profile_vectors"] = load_user_profile_vectors()
    
    # Optionally load processed item data and vocab if needed frequently by API
    # This part would typically be generated if other components are missing
    # For now, we assume they are generated by a separate script run.
    # If you want to generate them on startup if missing, add that logic here.

    print("--- ML Cache Status ---")
    for key, value in ML_DATA_CACHE.items():
        status = "Loaded" if value is not None else "NOT Loaded"
        if isinstance(value, dict) or isinstance(value, pd.DataFrame):
            status = f"Loaded ({len(value)} entries)" if not isinstance(value, pd.DataFrame) else f"Loaded (shape {value.shape})"
        elif hasattr(value, 'wv'): # Gensim model
             status = f"Loaded (vocab size {len(value.wv.index_to_key)})"

        print(f"{key}: {status}")
    print("-----------------------")


if __name__ == '__main__':
    # This script can be run to pre-process all data and train models.
    # Example: `python -m ml.embedding_generator` from `apps/python_ml_api`
    
    # Ensure .env is loaded for Supabase creds if running standalone
    from pathlib import Path
    from dotenv import load_dotenv
    env_path = Path(__file__).resolve().parent.parent / ".env" # python_ml_api/.env
    load_dotenv(dotenv_path=env_path)

    print("\nRunning FULL ML data processing and embedding generation workflow...")

    # 1. Fetch raw data
    raw_items_data = fetch_all_items_with_ingredients()
    if not raw_items_data:
        print("CRITICAL: No item data fetched. Halting.")
        exit()
    
    user_order_history_df = fetch_user_order_history()
    # It's okay if order history is empty for now, profiles won't be generated

    # 2. Process item data (standardize ingredients, create vocab)
    items_ml_df, vocabulary = process_item_data_for_ml(raw_items_data)
    if items_ml_df.empty or not vocabulary:
        print("CRITICAL: Item processing yielded no data or vocabulary. Halting.")
        exit()
    
    # Store for API use if needed directly
    ML_DATA_CACHE["item_df_for_ml"] = items_ml_df 
    ML_DATA_CACHE["ingredient_vocabulary"] = vocabulary


    # 3. Train or Load Ingredient Embeddings
    list_of_ingredient_lists = items_ml_df['standardized_ingredients_list'].tolist()
    
    # Attempt to load first
    embedding_model = load_ingredient_embedding_model()
    if embedding_model is None:
        print("No pre-trained ingredient model found. Training a new one...")
        embedding_model = train_ingredient_embeddings(
            list_of_standardized_ingredient_lists,
            # Hyperparameters from settings will be used by default
        )
    
    if embedding_model is None:
        print("CRITICAL: Could not train or load ingredient embedding model. Halting.")
        exit()
    
    ML_DATA_CACHE["ingredient_embedding_model"] = embedding_model
    print(f"Using embedding model with vector size: {embedding_model.vector_size}")

    # 4. Generate or Load Item Vectors
    all_item_vectors = load_item_vectors()
    if all_item_vectors is None: # Or if item_df has changed significantly
        print("No pre-computed item vectors found or regeneration needed. Generating new ones...")
        all_item_vectors = generate_all_item_vectors(items_ml_df, embedding_model)
    
    if not all_item_vectors:
        print("CRITICAL: Could not generate item vectors. Halting.")
        exit()
    ML_DATA_CACHE["item_vectors"] = all_item_vectors

    # 5. Generate or Load User Profiles (if order history exists)
    if not user_order_history_df.empty:
        user_profiles = load_user_profile_vectors()
        if user_profiles is None: # Or if item_vectors/orders changed
            print("No pre-computed user profiles found or regeneration needed. Generating new ones...")
            user_profiles = generate_initial_user_profiles(user_order_history_df, all_item_vectors)
        ML_DATA_CACHE["user_profile_vectors"] = user_profiles
    else:
        print("No order history to generate initial user profiles from.")
        ML_DATA_CACHE["user_profile_vectors"] = {} # Empty dict if no orders


    print("\n--- ML Data Processing and Embedding Generation Complete ---")
    print(f"Ingredient Vocab Size: {len(ML_DATA_CACHE.get('ingredient_vocabulary', []))}")
    print(f"Item Vectors Generated: {len(ML_DATA_CACHE.get('item_vectors', {}))}")
    print(f"User Profiles Generated: {len(ML_DATA_CACHE.get('user_profile_vectors', {}))}")
    if ML_DATA_CACHE.get("ingredient_embedding_model"):
        print("Ingredient embedding model is loaded.")
    print("----------------------------------------------------------")

