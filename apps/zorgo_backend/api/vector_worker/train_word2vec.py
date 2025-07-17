"""
This script trains a Word2Vec model from a given text corpus.
It's designed to be run once to generate the semantic vector model.
"""
import logging
from pathlib import Path
from gensim.models import Word2Vec
from gensim.models.callbacks import CallbackAny2Vec

# --- Configuration ---
CORPUS_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "training_corpus.txt"
MODELS_DIR = Path(__file__).resolve().parent / "models"
OUTPUT_MODEL_PATH = MODELS_DIR / "food2vec_large.model"

# Ensure the models directory exists
MODELS_DIR.mkdir(exist_ok=True)

# Word2Vec Model Parameters
VECTOR_SIZE = 16  # Dimensionality of the semantic vectors
WINDOW = 5        # Context window size
MIN_COUNT = 2     # Ignores all words with total frequency lower than this
EPOCHS = 50       # Number of training iterations over the corpus
WORKERS = 4       # Number of CPU cores to use

# --- Logging Setup ---
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- Training Progress Logger ---
class LossLogger(CallbackAny2Vec):
    """Logs the loss after each epoch."""
    def __init__(self):
        self.epoch = 0
        self.losses = []

    def on_epoch_end(self, model):
        loss = model.get_latest_training_loss()
        if self.epoch == 0:
            logging.info(f"Epoch {self.epoch + 1}/{EPOCHS} - Initial loss: {loss}")
        else:
            previous_loss = self.losses[-1]
            logging.info(f"Epoch {self.epoch + 1}/{EPOCHS} - Loss: {loss} (Change: {loss - previous_loss})")
        self.losses.append(loss)
        self.epoch += 1

# --- Main Training Logic ---
def main():
    """Trains and saves the Word2Vec model."""
    if not CORPUS_PATH.exists():
        logging.error(f"Corpus file not found at: {CORPUS_PATH}")
        logging.error("Please ensure the training_corpus.txt is in the /data directory.")
        return

    logging.info(f"Loading corpus from {CORPUS_PATH}...")
    # The input for Word2Vec is a list of lists of tokens (sentences)
    with open(CORPUS_PATH, 'r', encoding='utf-8') as f:
        sentences = [line.strip().split() for line in f]

    logging.info(f"Found {len(sentences)} sentences for training.")
    logging.info("Starting Word2Vec model training...")
    logging.info(f"Parameters: Vector Size={VECTOR_SIZE}, Window={WINDOW}, Min Count={MIN_COUNT}, Epochs={EPOCHS}")

    # Initialize and train the model
    model = Word2Vec(
        sentences=sentences,
        vector_size=VECTOR_SIZE,
        window=WINDOW,
        min_count=MIN_COUNT,
        workers=WORKERS,
        epochs=EPOCHS,
        compute_loss=True,
        callbacks=[LossLogger()]
    )

    logging.info("Training complete.")
    
    # Save the trained model
    logging.info(f"Saving model to {OUTPUT_MODEL_PATH}...")
    model.save(str(OUTPUT_MODEL_PATH))
    logging.info("Model saved successfully.")

    # --- Optional: Show some example vectors ---
    try:
        logging.info("\n--- Example Vector Lookups ---")
        test_words = ['chicken', 'beef', 'tomato', 'cheese', 'lettuce', 'onion']
        for word in test_words:
            if word in model.wv:
                logging.info(f"Vector for '{word}' exists.")
                # logging.info(model.wv[word]) # Uncomment to see the vector
            else:
                logging.warning(f"'{word}' not in vocabulary.")
        
        logging.info("\n--- Example Similarity ---")
        if 'chicken' in model.wv and 'beef' in model.wv:
             similarity = model.wv.similarity('chicken', 'beef')
             logging.info(f"Similarity between 'chicken' and 'beef': {similarity}")
        if 'tomato' in model.wv and 'cheese' in model.wv:
             similarity = model.wv.similarity('tomato', 'cheese')
             logging.info(f"Similarity between 'tomato' and 'cheese': {similarity}")
        if 'chicken' in model.wv and 'cheese' in model.wv:
             similarity = model.wv.similarity('chicken', 'cheese')
             logging.info(f"Similarity between 'chicken' and 'cheese': {similarity}")

    except Exception as e:
        logging.error(f"Error during example lookups: {e}")


if __name__ == "__main__":
    main() 