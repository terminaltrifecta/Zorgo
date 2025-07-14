# apps/python_ml_api/ml/embedding_generator.py

import pandas as pd
import numpy as np
# from gensim.models import Word2Vec, FastText
import os
import pickle # For saving/loading Python objects
# from app.core.config import settings # Use centralized settings
# from .data_loader import fetch_all_items_with_ingredients, fetch_user_order_history # For main execution
# from .ingredient_processing import process_item_data_for_ml # For main execution

# Simplified configuration for now - avoiding complex imports
from pathlib import Path

# Simple configuration
MODELS_DIR = Path(__file__).parent / "trained_models"
INGREDIENT_EMBEDDING_MODEL_PATH = MODELS_DIR / "ingredient_embeddings.model"
ITEM_VECTORS_PATH = MODELS_DIR / "item_vectors.pkl"
USER_PROFILE_VECTORS_PATH = MODELS_DIR / "user_profile_vectors.pkl"

# ML Params
VECTOR_SIZE = 100
WINDOW = 5
MIN_COUNT = 1
EPOCHS = 20
MODEL_TYPE = "word2vec"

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
    
    # For now, we'll skip loading complex models and just initialize empty structures
    # ML_DATA_CACHE["ingredient_embedding_model"] = load_ingredient_embedding_model()
    # ML_DATA_CACHE["item_vectors"] = load_item_vectors()
    # ML_DATA_CACHE["user_profile_vectors"] = load_user_profile_vectors()
    
    print("--- ML Cache Status ---")
    for key, value in ML_DATA_CACHE.items():
        status = "Loaded" if value is not None else "NOT Loaded"
        if isinstance(value, dict):
            status = f"Loaded ({len(value)} entries)" if value else "Empty dict"
        print(f"{key}: {status}")
    print("-----------------------")

# Simplified functions for the basic functionality needed by the API

def train_ingredient_embeddings(*args, **kwargs):
    """Placeholder for training embeddings"""
    print("Training embeddings - placeholder")
    return None

def load_ingredient_embedding_model(*args, **kwargs):
    """Placeholder for loading embedding model"""
    print("Loading embedding model - placeholder")
    return None

def get_vector_for_ingredient(*args, **kwargs):
    """Placeholder for getting ingredient vector"""
    return np.zeros(VECTOR_SIZE, dtype=np.float32)

def create_item_vector(*args, **kwargs):
    """Placeholder for creating item vector"""
    return np.random.rand(VECTOR_SIZE).astype(np.float32)

def generate_all_item_vectors(*args, **kwargs):
    """Placeholder for generating all item vectors"""
    return {}

def load_item_vectors(path=None):
    """Placeholder for loading item vectors"""
    return None

def generate_initial_user_profiles(*args, **kwargs):
    """Placeholder for generating user profiles"""
    return {}

def load_user_profile_vectors(path=None):
    """Placeholder for loading user profiles"""
    return None

