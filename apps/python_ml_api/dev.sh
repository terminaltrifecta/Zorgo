#!/bin/bash
# apps/python_ml_api/dev.sh
aidenalazo@fedora:~/Documents/GitHub/Zorgo/apps/python_ml_api$ uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
INFO:     Will watch for changes in these directories: ['/home/aidenalazo/Documents/GitHub/Zorgo/apps/python_ml_api']
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
INFO:     Started reloader process [722984] using StatReload

# Run Uvicorn
echo "Starting Python ML API server on port 8000..."
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir "$SCRIPT_DIR/app" --reload-dir "$SCRIPT_DIR/ml"

# Deactivate virtual environment when script exits (optional)
# deactivate