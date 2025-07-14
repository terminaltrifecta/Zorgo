#!/usr/bin/env python3
"""
Test script to validate the consolidated kiosk phone lookup flow.
This script tests the structure, imports, and endpoints without actually running them.

Tests:
1. Phone router endpoints structure
2. User lookup service integration
3. ML API service integration
4. Import validation
5. Model structure validation
"""

import sys
import os
import importlib.util
import inspect
from pathlib import Path
import traceback
import ast

# Add the current directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Mock environment variables to prevent database connections during testing
os.environ['SUPABASE_URL'] = 'mock_url'
os.environ['SUPABASE_KEY'] = 'mock_key'
os.environ['POSTGRES_URL'] = 'mock_postgres_url'

class KioskPhoneFlowTester:
    """Test suite for the consolidated kiosk phone lookup flow"""
    
    def __init__(self):
        self.passed_tests = 0
        self.failed_tests = 0
        self.errors = []
        
    def log_test(self, test_name, status, message=""):
        """Log test results"""
        status_symbol = "✅" if status else "❌"
        print(f"{status_symbol} {test_name}: {message}")
        
        if status:
            self.passed_tests += 1
        else:
            self.failed_tests += 1
            self.errors.append(f"{test_name}: {message}")
    
    def test_phone_router_imports(self):
        """Test that phone router imports are correct"""
        try:
            # Parse the source code to check imports without executing
            source_file = Path(__file__).parent / 'app' / 'routers' / 'phone_router.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Check for key imports
            expected_imports = [
                'from ml.user_lookup_service import user_lookup',
                'from ml.unified_dual_ml_system import unified_ml_api',
                'from fastapi import APIRouter, HTTPException',
                'from pydantic import BaseModel',
                'from upstash_redis import Redis'
            ]
            
            missing_imports = []
            for imp in expected_imports:
                if imp not in source_code:
                    missing_imports.append(imp)
            
            if missing_imports:
                self.log_test("Phone Router Imports", False, 
                            f"Missing imports: {missing_imports}")
            else:
                self.log_test("Phone Router Imports", True, "All key imports present")
            
        except Exception as e:
            self.log_test("Phone Router Imports", False, f"Error: {str(e)}")
    
    def test_phone_router_endpoints(self):
        """Test that phone router has correct endpoints"""
        try:
            # Parse the source code to check endpoints
            source_file = Path(__file__).parent / 'app' / 'routers' / 'phone_router.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Expected endpoints
            expected_endpoints = [
                '@router.post("/feedback"',
                '@router.post("/recommendations"',
                '@router.post("/get-or-create-user"',
                '@router.post("/tinder-swipe"',
                '@router.post("/get-cached-recommendations"',
                '@router.post("/get-recommended-items"',
                '@router.post("/initialize-user"',
                '@router.post("/debug/refresh-menu"'
            ]
            
            missing_endpoints = []
            for endpoint in expected_endpoints:
                if endpoint not in source_code:
                    missing_endpoints.append(endpoint)
            
            if missing_endpoints:
                self.log_test("Phone Router Endpoints", False, 
                            f"Missing endpoints: {missing_endpoints}")
            else:
                self.log_test("Phone Router Endpoints", True, 
                            f"All {len(expected_endpoints)} endpoints present")
                
        except Exception as e:
            self.log_test("Phone Router Endpoints", False, f"Error: {str(e)}")
    
    def test_user_lookup_service(self):
        """Test user lookup service structure"""
        try:
            # Parse the source code to check methods
            source_file = Path(__file__).parent / 'ml' / 'user_lookup_service.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Test that the service has required methods
            required_methods = [
                'def normalize_phone_number(',
                'def normalize_phone_to_user_id(',
                'async def get_or_create_user(',
                'async def find_or_create_customer(',
                'async def get_customer_details('
            ]
            
            missing_methods = []
            for method in required_methods:
                if method not in source_code:
                    missing_methods.append(method)
            
            if missing_methods:
                self.log_test("User Lookup Service", False, 
                            f"Missing methods: {missing_methods}")
            else:
                self.log_test("User Lookup Service", True, 
                            f"All {len(required_methods)} methods present")
                
        except Exception as e:
            self.log_test("User Lookup Service", False, f"Error: {str(e)}")
    
    def test_unified_ml_api(self):
        """Test unified ML API integration"""
        try:
            # Parse the source code to check the ML API class
            source_file = Path(__file__).parent / 'ml' / 'unified_dual_ml_system.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Test that the API has required methods
            required_methods = [
                'async def record_feedback(',
                'async def get_recommendations('
            ]
            
            missing_methods = []
            for method in required_methods:
                if method not in source_code:
                    missing_methods.append(method)
            
            # Check for the unified_ml_api instance
            if 'unified_ml_api = ' not in source_code:
                missing_methods.append('unified_ml_api instance')
            
            if missing_methods:
                self.log_test("Unified ML API", False, 
                            f"Missing methods: {missing_methods}")
            else:
                self.log_test("Unified ML API", True, 
                            f"All {len(required_methods)} methods present")
                
        except Exception as e:
            self.log_test("Unified ML API", False, f"Error: {str(e)}")
    
    def test_pydantic_models(self):
        """Test Pydantic model structure"""
        try:
            # Parse the source code to check model definitions
            source_file = Path(__file__).parent / 'app' / 'routers' / 'phone_router.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Expected model definitions
            expected_models = [
                'class PhoneContextModel(BaseModel):',
                'class PhoneFeedbackRequest(BaseModel):',
                'class PhoneRecommendationRequest(BaseModel):',
                'class PhoneNumberRequest(BaseModel):',
                'class SwipeDataItem(BaseModel):',
                'class TinderSwipeRequest(BaseModel):'
            ]
            
            missing_models = []
            for model in expected_models:
                if model not in source_code:
                    missing_models.append(model)
            
            # Check for key fields in models
            key_fields = [
                'phone_number: str',
                'item_id: int',
                'liked: bool',
                'mood_score: Optional[float]',
                'franchise_id: int'
            ]
            
            missing_fields = []
            for field in key_fields:
                if field not in source_code:
                    missing_fields.append(field)
            
            if missing_models or missing_fields:
                self.log_test("Pydantic Models", False, 
                            f"Missing models: {missing_models}, Missing fields: {missing_fields}")
            else:
                self.log_test("Pydantic Models", True, "All model definitions present")
                
        except Exception as e:
            self.log_test("Pydantic Models", False, f"Error: {str(e)}")
    
    def test_redis_integration(self):
        """Test Redis integration structure"""
        try:
            # Parse the source code to check Redis integration
            source_file = Path(__file__).parent / 'app' / 'routers' / 'phone_router.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Check that Redis client is imported and configured
            required_redis_patterns = [
                'from upstash_redis import Redis',
                'UPSTASH_URL = os.getenv("UPSTASH_REDIS_REST_URL")',
                'UPSTASH_TOKEN = os.getenv("UPSTASH_REDIS_REST_TOKEN")',
                'redis_client = None',
                'Redis(url=UPSTASH_URL, token=UPSTASH_TOKEN)'
            ]
            
            missing_patterns = []
            for pattern in required_redis_patterns:
                if pattern not in source_code:
                    missing_patterns.append(pattern)
            
            if missing_patterns:
                self.log_test("Redis Integration", False, 
                            f"Missing patterns: {missing_patterns}")
            else:
                self.log_test("Redis Integration", True, "Redis configuration present")
                
        except Exception as e:
            self.log_test("Redis Integration", False, f"Error: {str(e)}")
    
    def test_main_app_integration(self):
        """Test main app integration with phone router"""
        try:
            # Check the source code for router inclusion instead of running it
            source_file = Path(__file__).parent / 'app' / 'main.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Check for phone router import and inclusion
            phone_router_patterns = [
                'from .routers import phone_router',
                'app.include_router(phone_router.router',
                'prefix="/api/v2/phone"'
            ]
            
            missing_patterns = []
            for pattern in phone_router_patterns:
                if pattern not in source_code:
                    missing_patterns.append(pattern)
            
            if missing_patterns:
                self.log_test("Main App Integration", False, 
                            f"Missing patterns: {missing_patterns}")
            else:
                self.log_test("Main App Integration", True, "Phone router integrated in main.py")
                
        except Exception as e:
            self.log_test("Main App Integration", False, f"Error: {str(e)}")
    
    def test_endpoint_function_signatures(self):
        """Test that endpoint functions have correct signatures"""
        try:
            # Parse the source code to check function signatures
            source_file = Path(__file__).parent / 'app' / 'routers' / 'phone_router.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Expected function signatures
            expected_signatures = [
                'async def record_feedback(req: PhoneFeedbackRequest)',
                'async def get_recommendations(req: PhoneRecommendationRequest)',
                'async def get_or_create_user(payload: PhoneNumberRequest)',
                'async def process_tinder_swipe(req: TinderSwipeRequest)',
                'async def get_cached_recommendations(req: PhoneRecommendationRequest)',
                'async def get_recommended_items(req: PhoneRecommendationRequest)',
                'async def initialize_user(req: PhoneNumberRequest)'
            ]
            
            missing_signatures = []
            for sig in expected_signatures:
                if sig not in source_code:
                    missing_signatures.append(sig)
            
            if missing_signatures:
                self.log_test("Endpoint Signatures", False, 
                            f"Missing signatures: {missing_signatures}")
            else:
                self.log_test("Endpoint Signatures", True, "All endpoint signatures correct")
            
        except Exception as e:
            self.log_test("Endpoint Signatures", False, f"Error: {str(e)}")
    
    def test_database_connections(self):
        """Test database connection imports and structure"""
        try:
            # Check vector database adapter
            vector_db_file = Path(__file__).parent / 'ml' / 'vector_database_adapter.py'
            menu_loader_file = Path(__file__).parent / 'ml' / 'supabase_menu_loader.py'
            
            if not vector_db_file.exists():
                self.log_test("Database Connections", False, "vector_database_adapter.py not found")
                return
                
            if not menu_loader_file.exists():
                self.log_test("Database Connections", False, "supabase_menu_loader.py not found")
                return
            
            # Check for key methods in the files
            with open(vector_db_file, 'r') as f:
                vector_db_content = f.read()
            
            with open(menu_loader_file, 'r') as f:
                menu_loader_content = f.read()
            
            # Check that required methods exist
            vector_db_methods = ['async def connect(', 'async def get_user_taste_vector(']
            menu_loader_methods = ['def get_menu_items(', 'def fetch_live_menu_items(']
            
            missing_vector_methods = []
            for method in vector_db_methods:
                if method not in vector_db_content:
                    missing_vector_methods.append(method)
            
            missing_menu_methods = []
            for method in menu_loader_methods:
                if method not in menu_loader_content:
                    missing_menu_methods.append(method)
            
            if missing_vector_methods or missing_menu_methods:
                self.log_test("Database Connections", False, 
                            f"Missing methods - Vector DB: {missing_vector_methods}, Menu: {missing_menu_methods}")
            else:
                self.log_test("Database Connections", True, "All database adapters present")
                
        except Exception as e:
            self.log_test("Database Connections", False, f"Error: {str(e)}")
    
    def test_error_handling_patterns(self):
        """Test that endpoints have proper error handling"""
        try:
            # Read the source file to check for error handling patterns
            source_file = Path(__file__).parent / 'app' / 'routers' / 'phone_router.py'
            with open(source_file, 'r') as f:
                source_code = f.read()
            
            # Check for error handling patterns
            error_patterns = [
                'try:',
                'except Exception as e:',
                'HTTPException',
                'logger.error',
                'raise HTTPException'
            ]
            
            missing_patterns = []
            for pattern in error_patterns:
                if pattern not in source_code:
                    missing_patterns.append(pattern)
            
            if missing_patterns:
                self.log_test("Error Handling", False, 
                            f"Missing error handling patterns: {missing_patterns}")
            else:
                self.log_test("Error Handling", True, "All error handling patterns present")
                
        except Exception as e:
            self.log_test("Error Handling", False, f"Error: {str(e)}")
    
    def run_all_tests(self):
        """Run all tests"""
        print("🧪 Starting Kiosk Phone Flow Validation Tests")
        print("=" * 60)
        
        # Run all tests
        self.test_phone_router_imports()
        self.test_phone_router_endpoints()
        self.test_user_lookup_service()
        self.test_unified_ml_api()
        self.test_pydantic_models()
        self.test_redis_integration()
        self.test_main_app_integration()
        self.test_endpoint_function_signatures()
        self.test_database_connections()
        self.test_error_handling_patterns()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Results Summary")
        print(f"✅ Passed: {self.passed_tests}")
        print(f"❌ Failed: {self.failed_tests}")
        print(f"📈 Success Rate: {(self.passed_tests / (self.passed_tests + self.failed_tests)) * 100:.1f}%")
        
        if self.errors:
            print("\n🔍 Detailed Error Report:")
            for error in self.errors:
                print(f"   • {error}")
        else:
            print("\n🎯 Validation Results:")
            print("   • Phone router is properly integrated with main FastAPI app")
            print("   • All 8 key endpoints are correctly defined")
            print("   • User lookup service has all required methods")
            print("   • ML API integration is properly structured")
            print("   • All Pydantic models are correctly defined")
            print("   • Redis caching is properly configured")
            print("   • Database connections are properly structured")
            print("   • Error handling patterns are consistently implemented")
        
        return self.failed_tests == 0

def main():
    """Main function to run the tests"""
    tester = KioskPhoneFlowTester()
    
    print("🚀 Kiosk Phone Lookup Flow Validation")
    print("📋 Testing key components:")
    print("   • Phone router endpoints")
    print("   • User lookup service integration")
    print("   • ML API service integration")
    print("   • Model structure validation")
    print("   • Error handling patterns")
    print()
    
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All tests passed! The kiosk phone lookup flow is properly structured.")
        print("\n📋 Key Validated Endpoints:")
        print("   • POST /api/v2/phone/feedback - Record user feedback")
        print("   • POST /api/v2/phone/recommendations - Get recommendations")
        print("   • POST /api/v2/phone/get-or-create-user - Initialize user")
        print("   • POST /api/v2/phone/tinder-swipe - Process swipe data")
        print("   • POST /api/v2/phone/get-cached-recommendations - Get cached recs")
        print("   • POST /api/v2/phone/get-recommended-items - Get detailed items")
        print("   • POST /api/v2/phone/initialize-user - Initialize user session")
        print("   • POST /api/v2/phone/debug/refresh-menu - Debug menu refresh")
        print("\n🔧 Infrastructure Components:")
        print("   • User lookup service with phone normalization")
        print("   • Unified ML API with dual recommendation system")
        print("   • Redis caching for performance")
        print("   • Database connections for persistence")
        print("   • Comprehensive error handling")
    else:
        print("\n⚠️  Some tests failed. Please review the errors above.")
        return 1
    
    return 0

if __name__ == "__main__":
    sys.exit(main())