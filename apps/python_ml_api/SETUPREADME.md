ZORGO Python ML Recommendation API (apps/python_ml_api/)

This directory contains the Python-based FastAPI service responsible for generating food recommendations using machine learning.
Project Purpose

The primary goal of this service is to:

    Process food item data (especially ingredients) and historical user order data from Supabase.

    Train machine learning models (initially ingredient embeddings, then item and user profile vectors) to understand food characteristics and user preferences.

    Expose API endpoints that provide personalized food recommendations for users.

    Allow for real-time updates to user taste profiles based on interactions (e.g., "like/dislike" swipes).

File Structure & Purpose

Here's a breakdown of the key files and directories:

    .env:

        Purpose: Stores environment-specific configurations and sensitive credentials (e.g., Supabase URL, Supabase Service Role Key, frontend development URL).

        Note: This file should be in .gitignore and not committed to version control. Each developer will have their own.

    requirements.txt:

        Purpose: Lists all the Python libraries (dependencies) required for this service to run (e.g., FastAPI, Uvicorn, Pandas, NLTK, Gensim, Supabase client).

        Usage: Installed via pip install -r requirements.txt within the project's virtual environment.

    package.json:

        Purpose: Makes this Python service recognizable by Turborepo (our monorepo management tool).

        Contains: Scripts for common tasks like starting the development server (dev), linting (lint), formatting (format), setting up NLTK data (setup_nltk), and running data processing steps (process_data).

    dev.sh:

        Purpose: A shell script used by the dev command in package.json. It activates the Python virtual environment (.venv) and starts the Uvicorn server for FastAPI with live reloading.

    app/: Main directory for the FastAPI web application code.

        app/core/config.py:

            Purpose: Loads settings from the .env file and makes them accessible as a typed Settings object throughout the application.

        app/core/supabase_client.py:

            Purpose: Initializes and provides a reusable Supabase client instance for database interactions.

        app/main.py:

            Purpose: The main entry point for the FastAPI application.

            Responsibilities: Initializes the FastAPI app, sets up CORS (Cross-Origin Resource Sharing) to allow communication with the frontend, loads ML models/data on startup, and includes API routers.

        app/routers/recommendations_router.py:

            Purpose: Defines API endpoints (URLs) specifically for recommendation-related actions.

            Examples:

                GET /recommendations/{user_id}: Fetches recommendations for a user.

                POST /swipe: Receives user like/dislike actions to update their taste profile.

        app/services/recommendation_service.py (Conceptual/To Be Expanded):

            Purpose: Intended to house the core business logic for generating recommendations and updating profiles, keeping router files cleaner.

        app/models_schemas/rec_schemas.py:

            Purpose: Defines Pydantic models for data validation and serialization of API request and response bodies. Ensures data consistency.

        app/__init__.py, app/routers/__init__.py, etc.:

            Purpose: Empty files that tell Python to treat these directories as packages, allowing for modular imports.

    ml/: Directory for all machine learning specific code.

        ml/data_loader.py:

            Purpose: Responsible for fetching raw data from Supabase needed for ML.

            Functions: Fetches item details (including ingredients) and user order history (joining orders and ordered_items tables).

        ml/ingredient_processing.py:

            Purpose: Cleans and standardizes raw ingredient data fetched by data_loader.py.

            Functions: Lemmatizes ingredient names, converts to lowercase, handles basic synonyms, and builds a vocabulary of unique, standardized ingredients.

        ml/embedding_generator.py:

            Purpose: Core script for building the "intelligence" of the system.

            Functions:

                Trains ingredient embeddings (numerical vectors for each ingredient) using models like Word2Vec/FastText.

                Creates item vectors by aggregating the embeddings of their constituent ingredients.

                Generates initial user profile vectors by averaging the item vectors of dishes they've historically ordered.

                Saves these trained models and generated vectors to files for later loading.

                Provides a ML_DATA_CACHE dictionary to hold these components in memory for fast API access.

        ml/trained_models/:

            Purpose: Directory (created automatically) where serialized ML models (e.g., Gensim ingredient embedding model) and pre-computed vectors (item vectors, user profiles) are stored.

            Note: Large model files in this directory might be added to .gitignore if not versioned directly.

        ml/__init__.py:

            Purpose: Empty file to make the ml directory a Python package.

Getting Started

    Ensure Python 3.10+ is installed.

    Navigate to apps/python_ml_api.

    Create and activate a virtual environment: python3 -m venv .venv && source .venv/bin/activate.

    Install dependencies: pip install -r requirements.txt.

    Set up NLTK data: npm run setup_nltk (or pnpm setup_nltk from this dir, or python -m nltk.downloader ... directly).

    Copy .env.example to .env (if available) and fill in your Supabase credentials.

    Run the data processing pipeline (one-time setup or when data changes significantly):

        Activate .venv.

        Run python -m ml.embedding_generator (this script now calls data_loader and ingredient_processing as part of its main workflow).

    Start the development server: npm run dev (or pnpm dev, or ./dev.sh).

This service will then be accessible (by default) at http://localhost:8000.