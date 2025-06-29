# apps/python_ml_api/app/core/config.py
import os
from dotenv import load_dotenv
from pathlib import Path

# Determine the base directory of the python_ml_api app
# This assumes config.py is in app/core/
APP_DIR = Path(__file__).resolve().parent.parent.parent

# Load environment variables from .env file in the root of python_ml_api
env_path = APP_DIR / ".env"
load_dotenv(dotenv_path=env_path)

class Settings:
    PROJECT_NAME: str = "ZORGO Recommendation ML API"
    VERSION: str = "0.1.0"

    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "") # Use SERVICE_ROLE_KEY for backend
    
    FRONTEND_DEV_URL: str = os.getenv("FRONTEND_DEV_URL", "http://localhost:3000")

    # ML Model paths (relative to the python_ml_api root)
    MODELS_BASE_DIR: Path = APP_DIR / "ml" / "trained_models"
    INGREDIENT_EMBEDDING_MODEL_PATH: Path = MODELS_BASE_DIR / "ingredient_embeddings.model"
    ITEM_VECTORS_PATH: Path = MODELS_BASE_DIR / "item_vectors.pkl"
    USER_PROFILE_VECTORS_PATH: Path = MODELS_BASE_DIR / "user_profile_vectors.pkl"

    # ML Params from .env or defaults
    INGREDIENT_EMBEDDING_VECTOR_SIZE: int = int(os.getenv("INGREDIENT_EMBEDDING_VECTOR_SIZE", 100))
    INGREDIENT_EMBEDDING_WINDOW: int = int(os.getenv("INGREDIENT_EMBEDDING_WINDOW", 5))
    INGREDIENT_EMBEDDING_MIN_COUNT: int = int(os.getenv("INGREDIENT_EMBEDDING_MIN_COUNT", 1))
    INGREDIENT_EMBEDDING_EPOCHS: int = int(os.getenv("INGREDIENT_EMBEDDING_EPOCHS", 20))
    INGREDIENT_EMBEDDING_MODEL_TYPE: str = os.getenv("INGREDIENT_EMBEDDING_MODEL_TYPE", "word2vec")


settings = Settings()

# Ensure models directory exists when settings are loaded
settings.MODELS_BASE_DIR.mkdir(parents=True, exist_ok=True)

if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
    print("WARNING: SUPABASE_URL or SUPABASE_KEY environment variables are not set.")
    print(f"Attempted to load from: {env_path}")
