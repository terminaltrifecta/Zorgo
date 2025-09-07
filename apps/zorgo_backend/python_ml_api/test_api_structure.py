#!/usr/bin/env python3
"""
Test the cleaned up API structure without requiring database connections
"""

import os
import sys
from unittest.mock import patch, MagicMock

# Mock environment variables
mock_env = {
    'SUPABASE_URL': 'https://mock.supabase.co',
    'SUPABASE_KEY': 'mock_key',
    'DATABASE_URL': 'postgresql://mock:mock@localhost/mock',
    'UPSTASH_REDIS_REST_URL': 'https://mock.upstash.io',
    'UPSTASH_REDIS_REST_TOKEN': 'mock_token'
}

def test_api_structure():
    """Test that the cleaned up API structure works"""
    print("🧪 Testing cleaned up API structure...")
    
    # Mock environment variables
    with patch.dict(os.environ, mock_env):
        # Mock database connections
        with patch('ml.vector_database_adapter.VectorDatabaseAdapter') as mock_adapter:
            mock_adapter.return_value = MagicMock()
            
            # Mock Redis connection
            with patch('upstash_redis.Redis') as mock_redis:
                mock_redis.return_value = MagicMock()
                
                try:
                    # Test FastAPI app import
                    from app.main import app
                    print("✅ FastAPI app loads successfully")
                    
                    # Test that we have the right number of routes
                    routes = []
                    for route in app.routes:
                        if hasattr(route, 'path') and hasattr(route, 'methods'):
                            routes.append(f"{list(route.methods)[0]} {route.path}")
                    
                    print(f"✅ Found {len(routes)} routes")
                    
                    # Check essential routes exist
                    essential_routes = [
                        'GET /',
                        'GET /health',
                        'POST /api/v2/phone/get-or-create-user',
                        'POST /api/v2/phone/get-recommended-items',
                        'POST /api/v2/phone/tinder-swipe',
                        'POST /api/v2/phone/feedback',
                        'POST /api/v2/phone/get-cached-recommendations'
                    ]
                    
                    found_routes = set(routes)
                    missing_routes = []
                    
                    for route in essential_routes:
                        if route not in found_routes:
                            missing_routes.append(route)
                    
                    if missing_routes:
                        print(f"❌ Missing essential routes: {missing_routes}")
                        return False
                    else:
                        print("✅ All essential routes found")
                    
                    # Test phone router import
                    from app.routers.phone_router import router
                    print("✅ Phone router imports successfully")
                    
                    # Check router has expected endpoints
                    phone_routes = []
                    for route in router.routes:
                        if hasattr(route, 'path') and hasattr(route, 'methods'):
                            phone_routes.append(f"{list(route.methods)[0]} {route.path}")
                    
                    print(f"✅ Phone router has {len(phone_routes)} endpoints")
                    
                    # Display all routes for verification
                    print("\n📋 All API Routes:")
                    for route in sorted(routes):
                        print(f"  {route}")
                    
                    return True
                    
                except Exception as e:
                    print(f"❌ Error loading API: {e}")
                    return False

def test_vector_worker():
    """Test vector worker structure"""
    print("\n🔧 Testing vector worker structure...")
    
    try:
        # Test that main vector worker file exists and has main function
        sys.path.insert(0, '../vector_worker')
        
        with patch.dict(os.environ, mock_env):
            # Mock database connection
            with patch('psycopg.AsyncConnection.connect') as mock_connect:
                mock_connect.return_value = MagicMock()
                
                # Mock Redis
                with patch('upstash_redis.Redis') as mock_redis:
                    mock_redis.return_value = MagicMock()
                    
                    # Import vector worker components
                    from vector_worker.main import main, process_vector_batch
                    print("✅ Vector worker main module loads successfully")
                    
                    # Check for essential functions
                    essential_functions = [
                        'process_vector_batch',
                        'process_recs_batch', 
                        'process_contextual_updates',
                        'update_all_user_vectors',
                        'precompute_all_recommendations'
                    ]
                    
                    import vector_worker.main as vm
                    found_functions = []
                    missing_functions = []
                    
                    for func_name in essential_functions:
                        if hasattr(vm, func_name):
                            found_functions.append(func_name)
                        else:
                            missing_functions.append(func_name)
                    
                    if missing_functions:
                        print(f"❌ Missing vector worker functions: {missing_functions}")
                        return False
                    else:
                        print("✅ All essential vector worker functions found")
                    
                    print(f"✅ Vector worker has {len(found_functions)} essential functions")
                    return True
                    
    except Exception as e:
        print(f"❌ Error testing vector worker: {e}")
        return False

def main():
    """Run all structure tests"""
    print("🚀 Testing Cleaned Up Zorgo ML System Structure")
    print("=" * 60)
    
    # Test API structure
    api_success = test_api_structure()
    
    # Test vector worker structure
    worker_success = test_vector_worker()
    
    print("\n" + "=" * 60)
    print("📊 Structure Test Summary")
    print("=" * 60)
    
    if api_success:
        print("✅ Python ML API structure is clean and working")
    else:
        print("❌ Python ML API structure has issues")
    
    if worker_success:
        print("✅ Vector worker structure is clean and working")
    else:
        print("❌ Vector worker structure has issues")
    
    if api_success and worker_success:
        print("\n🎉 All structure tests passed! Ready for Railway deployment!")
        return 0
    else:
        print("\n❌ Some structure tests failed. Fix issues before deployment.")
        return 1

if __name__ == "__main__":
    exit_code = main()
    sys.exit(exit_code)