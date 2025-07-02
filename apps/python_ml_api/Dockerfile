# apps/python_ml_api/Dockerfile

# --- Stage 1: Build Stage ---
# Use an official Python runtime as a parent image
# Choose a specific Python version that matches your development environment
FROM python:3.11-slim-bullseye AS builder

# Set the working directory in the container
WORKDIR /opt/app

# Prevent python from writing pyc files to disc (optional)
ENV PYTHONDONTWRITEBYTECODE 1
# Ensure python output is sent straight to terminal (optional)
ENV PYTHONUNBUFFERED 1

# Install system dependencies that might be needed by some Python packages
# (e.g., for Pillow, numpy, scipy, or database connectors)
# Add any other build-time dependencies here if needed
# RUN apt-get update && apt-get install -y --no-install-recommends gcc build-essential

# Install poetry or pipenv if you are using them, otherwise pip is fine
# For pip:
COPY requirements.txt .
RUN pip wheel --no-cache-dir --no-deps --wheel-dir /opt/app/wheels -r requirements.txt

# --- Stage 2: Final Stage ---
FROM python:3.11-slim-bullseye AS final

WORKDIR /app

# Create a non-root user for security
RUN addgroup --system app && adduser --system --group app
# RUN useradd --create-home appuser # Alternative for other base images

# Copy Python dependencies from the build stage
COPY --from=builder /opt/app/wheels /wheels
COPY --from=builder /opt/app/requirements.txt .

# Install dependencies
# Ensure these are installed as the non-root user or fix permissions later
RUN pip install --no-cache-dir /wheels/*
# Ensure psycopg-binary is installed for async Postgres support
RUN pip install --no-cache-dir "psycopg[binary]==3.1.18"

# Copy the application code into the container
# Ensure the paths here match your project structure within python_ml_api
COPY ./app ./app
COPY ./ml ./ml
# Copy any other necessary files or directories (e.g., trained_models if they are small)

# Change ownership of the app directory to the non-root user
# This step is important for security.
RUN chown -R app:app /app
USER app

# Expose the port the app runs on
EXPOSE 8000

# Command to run the Uvicorn server
# The host 0.0.0.0 makes the server accessible from outside the container
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]