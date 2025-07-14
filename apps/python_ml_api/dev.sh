#!/bin/bash
# apps/python_ml_api/dev.sh

# Get the directory of the script
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )"

# Activate virtual environment
if [ -d "$SCRIPT_DIR/.venv" ]; then
  echo "Activating virtual environment..."
  source "$SCRIPT_DIR/.venv/bin/activate"
else
  echo "Error: Virtual environment .venv not found in $SCRIPT_DIR."
  echo "Please create it first: python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt"
  exit 1
fi

# Run Uvicorn
echo "Starting Python ML API server on port 8000..."
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir "$SCRIPT_DIR/app" --reload-dir "$SCRIPT_DIR/ml"

# Deactivate virtual environment when script exits (optional)
# deactivate