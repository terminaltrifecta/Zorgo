#!/usr/bin/env bash
# Vector Worker Runner Script
# This script runs the vector worker and can be called by cron or manually

set -euo pipefail

# Get the directory of this script
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Set up logging
LOG_DIR="$SCRIPT_DIR/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/vector_worker_$(date +%Y%m%d_%H%M%S).log"

echo "🚀 Starting Vector Worker at $(date)" | tee -a "$LOG_FILE"
echo "📝 Logging to: $LOG_FILE" | tee -a "$LOG_FILE"

# Check required environment variables
if [ -z "${DATABASE_URL:-}" ]; then
    echo "❌ ERROR: DATABASE_URL environment variable is not set" | tee -a "$LOG_FILE"
    exit 1
fi

echo "✅ DATABASE_URL is set" | tee -a "$LOG_FILE"

if [ -n "${UPSTASH_REDIS_REST_URL:-}" ] && [ -n "${UPSTASH_REDIS_REST_TOKEN:-}" ]; then
    echo "✅ Redis configuration found" | tee -a "$LOG_FILE"
else
    echo "⚠️  Redis configuration not found, caching will be disabled" | tee -a "$LOG_FILE"
fi

# Run the vector worker
echo "🔄 Starting vector worker process..." | tee -a "$LOG_FILE"

if python main.py >> "$LOG_FILE" 2>&1; then
    echo "✅ Vector worker completed successfully at $(date)" | tee -a "$LOG_FILE"
    exit 0
else
    echo "❌ Vector worker failed at $(date)" | tee -a "$LOG_FILE"
    exit 1
fi 