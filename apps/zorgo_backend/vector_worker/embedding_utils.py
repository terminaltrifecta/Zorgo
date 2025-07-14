import os
import logging
import numpy as np
from gensim.models import Word2Vec
from pathlib import Path
import psycopg2
import re

# --- Basic Setup ---
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"), format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# --- Dimensions ---
NUTRITIONAL_DIM = 10     # USDA slice
MOLECULAR_SLICE = 6      # first 6 of FoodB – placeholder zeros until loader runs
BIO_DIM = NUTRITIONAL_DIM + MOLECULAR_SLICE  # 16

SEMANTIC_DIM = 16
CONTEXTUAL_DIM = 16
META_DIM = 16  # enlarged

VECTOR_DIMENSION = BIO_DIM + SEMANTIC_DIM + CONTEXTUAL_DIM + META_DIM

# --- Global Cache ---
WORD2VEC_MODEL = None

# --- Model & Data Loading ---
def load_word2vec_model():
    """Loads the Word2Vec model into the global cache."""
    global WORD2VEC_MODEL
    if WORD2VEC_MODEL is None:
        model_path = Path(__file__).resolve().parent / "models" / "food2vec_large.model"
        if not model_path.exists():
            logger.error(f"Word2Vec model not found at {model_path}")
            raise FileNotFoundError(f"Word2Vec model not found at {model_path}")
        WORD2VEC_MODEL = Word2Vec.load(str(model_path))
        logger.info("Word2Vec model loaded successfully into cache.")

def get_semantic_vector(ingredient: str) -> np.ndarray:
    """Generates a semantic vector for an ingredient by averaging word vectors."""
    if WORD2VEC_MODEL is None:
        load_word2vec_model()
    
    clean_ingredient = re.sub(r'[^a-z\s]', '', ingredient.lower()).strip()
    words = clean_ingredient.split()
    
    word_vectors = [WORD2VEC_MODEL.wv[word] for word in words if word in WORD2VEC_MODEL.wv]
    
    if not word_vectors:
        return np.zeros(SEMANTIC_DIM, dtype=np.float32)
        
    return np.mean(word_vectors, axis=0).astype(np.float32)

def get_nutritional_vector(ingredient: str, nutritional_data_row: dict) -> np.ndarray:
    """Retrieves and formats the nutritional vector for an ingredient from a CSV row."""
    # The nutritional_data_row is a dictionary from the CSV reader
    
    feature_order = [
        'energy', 'protein', 'fat', 'carbohydrates', 
        'fiber', 'sodium',
        # Fill in the rest with 0s to match the old dimension if they don't exist
        'calories', 'sugar_total_g', 'cholesterol_mg', 'potassium_mg'
    ]
    
    vector = []
    for feature in feature_order:
        value = nutritional_data_row.get(feature, 0)
        try:
            vector.append(float(value))
        except (ValueError, TypeError):
            vector.append(0.0) # Default to 0 if value is not a valid float
            
    # Ensure the vector has the correct dimension
    while len(vector) < NUTRITIONAL_DIM:
        vector.append(0.0)
    
    return np.array(vector[:NUTRITIONAL_DIM], dtype=np.float32)

def get_ingredient_franken_vector(ingredient_name: str, csv_row: dict) -> dict:
    """Assembles the full initial 'Franken-vector' for an ingredient."""
    logger.debug(f"Generating Franken-vector for: {ingredient_name}")
    
    nutritional_vector = get_nutritional_vector(ingredient_name, csv_row)
    # pad with zeros for molecular slice (6 dims)
    bio_vector = np.concatenate([nutritional_vector, np.zeros(MOLECULAR_SLICE, dtype=np.float32)])
    semantic_vector = get_semantic_vector(ingredient_name)
    meta_vector = np.zeros(META_DIM, dtype=np.float32)
    contextual_vector = np.zeros(CONTEXTUAL_DIM, dtype=np.float32)
    
    return {
        "bio": bio_vector,
        "semantic": semantic_vector,
        "meta": meta_vector,
        "contextual": contextual_vector,
    }
