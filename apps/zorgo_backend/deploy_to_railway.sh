#!/bin/bash

# Zorgo Kiosk ML System - Railway Deployment Script
# This script helps deploy both the ML API and Vector Worker to Railway

set -e

echo "🚂 Zorgo Kiosk ML System - Railway Deployment"
echo "=============================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check if Railway CLI is installed
if ! command -v railway &> /dev/null; then
    echo -e "${RED}❌ Railway CLI not found. Please install it first:${NC}"
    echo "npm install -g @railway/cli"
    exit 1
fi

# Check if user is logged in to Railway
if ! railway auth whoami &> /dev/null; then
    echo -e "${YELLOW}⚠️  Not logged in to Railway. Please login:${NC}"
    echo "railway login"
    exit 1
fi

echo -e "${GREEN}✅ Railway CLI ready${NC}"

# Function to deploy a service
deploy_service() {
    local service_name=$1
    local service_dir=$2
    local description=$3
    
    echo -e "\n${BLUE}🚀 Deploying ${service_name}${NC}"
    echo "Description: ${description}"
    echo "Directory: ${service_dir}"
    
    cd "${service_dir}"
    
    # Check if railway.toml exists
    if [ ! -f "railway.toml" ]; then
        echo -e "${RED}❌ railway.toml not found in ${service_dir}${NC}"
        return 1
    fi
    
    # Initialize Railway project if needed
    if [ ! -f ".railway" ]; then
        echo -e "${YELLOW}📋 Initializing Railway project...${NC}"
        railway init
    fi
    
    # Deploy the service
    echo -e "${BLUE}📦 Deploying to Railway...${NC}"
    railway up
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ ${service_name} deployed successfully!${NC}"
        
        # Get the service URL
        SERVICE_URL=$(railway status --json | jq -r '.deployments[0].url // "URL not available"')
        echo -e "${GREEN}🌐 Service URL: ${SERVICE_URL}${NC}"
    else
        echo -e "${RED}❌ Failed to deploy ${service_name}${NC}"
        return 1
    fi
    
    cd ..
}

# Deploy ML API
echo -e "\n${BLUE}📋 Step 1: Deploy Python ML API${NC}"
deploy_service "Zorgo Kiosk ML API" "python_ml_api" "Streamlined API with 5 essential endpoints"

# Deploy Vector Worker
echo -e "\n${BLUE}📋 Step 2: Deploy Vector Worker${NC}"
deploy_service "Zorgo Vector Worker" "vector_worker" "Background processing for ML vectors"

echo -e "\n${GREEN}🎉 Deployment Complete!${NC}"
echo "=============================================="
echo -e "${BLUE}📋 Next Steps:${NC}"
echo "1. Set environment variables in Railway dashboard:"
echo "   - DATABASE_URL (PostgreSQL connection)"
echo "   - SUPABASE_URL (Supabase project URL)"
echo "   - SUPABASE_KEY (Supabase anon key)"
echo "   - UPSTASH_REDIS_REST_URL (Redis REST URL)"
echo "   - UPSTASH_REDIS_REST_TOKEN (Redis auth token)"
echo ""
echo "2. Update kiosk app config with ML API URL"
echo "3. Run end-to-end tests with: python test_end_to_end.py"
echo ""
echo -e "${GREEN}🚀 Your Zorgo Kiosk ML System is now deployed on Railway!${NC}"