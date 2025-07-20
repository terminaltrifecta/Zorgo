#!/bin/bash

# Quick Railway deployment fix script
# Run this from zorgo_backend directory

echo "🚂 Railway Deployment Fix"
echo "========================="

# Check current directory
CURRENT_DIR=$(pwd)
echo "Current directory: $CURRENT_DIR"

# Check if we're in the right directory
if [[ "$CURRENT_DIR" != *"zorgo_backend" ]]; then
    echo "❌ Wrong directory! Navigating to zorgo_backend..."
    cd /home/aidenalazo/Documents/GitHub/Zorgo/apps/zorgo_backend
    echo "✅ Now in: $(pwd)"
fi

# Verify directory contents
echo "📁 Directory contents:"
ls -la | grep -E "(python_ml_api|vector_worker|railway.toml)"

# Check if railway.toml exists
if [ ! -f "railway.toml" ]; then
    echo "❌ railway.toml not found!"
    exit 1
fi

echo "✅ railway.toml found"

# Check if directories exist
if [ ! -d "python_ml_api" ]; then
    echo "❌ python_ml_api directory not found!"
    exit 1
fi

if [ ! -d "vector_worker" ]; then
    echo "❌ vector_worker directory not found!"
    exit 1
fi

echo "✅ Both service directories found"

# Check Railway CLI
if ! command -v railway &> /dev/null; then
    echo "❌ Railway CLI not found. Install with: npm install -g @railway/cli"
    exit 1
fi

echo "✅ Railway CLI found"

# Deploy
echo "🚀 Deploying services..."
railway up

echo "🎉 Deployment complete!"
echo "📋 Next steps:"
echo "1. Set environment variables in Railway dashboard"
echo "2. Update kiosk config with service URLs"
echo "3. Test with: python test_end_to_end.py"