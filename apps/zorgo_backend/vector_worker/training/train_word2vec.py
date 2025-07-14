import gensim
from gensim.models import Word2Vec
import os
import logging

# --- Configuration ---
CORPUS_FILE = "data/large_training_corpus.txt"
MODEL_OUTPUT_PATH = "apps/vector_worker/models/food2vec_large.model"
MODEL_PARAMS = {
    "vector_size": 16,  # Dimensionality of the semantic vectors
    "window": 5,        # Context window size
    "min_count": 5,     # Increased min_count due to larger corpus
    "sg": 1,            # 1 for skip-gram; 0 for CBOW
    "hs": 0,            # 0 for negative sampling
    "negative": 5,      # Number of negative samples
    "epochs": 25,       # Increased epochs for more thorough training
    "workers": os.cpu_count() or 1,
}

# --- Logging Setup ---
logging.basicConfig(
    format="%(asctime)s : %(levelname)s : %(message)s", level=logging.INFO
)

def train_model():
    """
    Trains a Word2Vec model on the prepared corpus and saves it.
    """
    if not os.path.exists(CORPUS_FILE):
        logging.error(f"Corpus file not found at: {CORPUS_FILE}")
        logging.error("Please run build_corpus.py first.")
        return

    logging.info("Loading corpus for training...")
    # LineSentence reads a text file where each line is a sentence (a recipe)
    sentences = gensim.models.word2vec.LineSentence(CORPUS_FILE)

    logging.info(f"Training Word2Vec model with parameters: {MODEL_PARAMS}")
    model = Word2Vec(sentences, **MODEL_PARAMS)

    logging.info("Training complete.")
    
    # Create the directory for the model if it doesn't exist
    os.makedirs(os.path.dirname(MODEL_OUTPUT_PATH), exist_ok=True)
    
    logging.info(f"Saving model to: {MODEL_OUTPUT_PATH}")
    model.save(MODEL_OUTPUT_PATH)
    
    logging.info("Model saved successfully.")
    
    # --- Example Usage ---
    try:
        logging.info("--- Model Test ---")
        test_word = 'sugar'
        if test_word in model.wv:
            similar_words = model.wv.most_similar(test_word, topn=5)
            logging.info(f"Words most similar to '{test_word}': {similar_words}")
        else:
            logging.warning(f"Test word '{test_word}' not in vocabulary.")
    except Exception as e:
        logging.error(f"Error during model test: {e}")


if __name__ == "__main__":
    train_model() 