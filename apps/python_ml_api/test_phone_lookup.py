#!/usr/bin/env python3

"""
Test script to verify phone number lookup functionality
"""

import os
import sys
import asyncio
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add the current directory to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

async def test_phone_lookup():
    """Test phone number lookup with your phone number"""
    
    print("🔄 Testing phone number lookup functionality...")
    
    try:
        # Import our customer service
        from ml.supabase_customer_service import supabase_customer_service
        
        # Test with your phone number
        phone_number = "5863501415"
        print(f"📱 Looking up phone number: {phone_number}")
        
        # Test customer lookup
        customer_data = supabase_customer_service.get_customer_by_phone(phone_number)
        
        if customer_data:
            print(f"✅ Found customer:")
            print(f"   Customer ID: {customer_data['customer_id']}")
            print(f"   Name: {customer_data.get('first_name', 'Unknown')} {customer_data.get('last_name', '')}")
            print(f"   Phone: {customer_data.get('phone_number', 'Unknown')}")
            print(f"   Email: {customer_data.get('email', 'Unknown')}")
            print(f"   Points: {customer_data.get('points', 0)}")
            
            # Test order history lookup
            print(f"\n📊 Looking up order history...")
            order_history = supabase_customer_service.get_order_history_by_phone(phone_number)
            
            if order_history:
                print(f"✅ Found {len(order_history)} order items:")
                for i, order_item in enumerate(order_history[:5]):  # Show first 5
                    print(f"   {i+1}. Item ID: {order_item['item_id']}, Quantity: {order_item['quantity']}, Date: {order_item['time_placed']}")
                if len(order_history) > 5:
                    print(f"   ... and {len(order_history) - 5} more items")
            else:
                print("❌ No order history found")
                
        else:
            print(f"❌ No customer found for phone number: {phone_number}")
            
            # Check if Supabase connection works at all
            if supabase_customer_service.supabase:
                print("✅ Supabase connection is working")
                
                # Try to list some customers (first 3)
                try:
                    response = supabase_customer_service.supabase.table("customers").select("customer_id, first_name, phone_number").limit(3).execute()
                    print(f"📋 Sample customers in database:")
                    for customer in response.data:
                        print(f"   ID: {customer['customer_id']}, Name: {customer.get('first_name', 'Unknown')}, Phone: {customer.get('phone_number', 'Unknown')}")
                except Exception as e:
                    print(f"❌ Error listing customers: {e}")
            else:
                print("❌ Supabase connection failed")
        
    except Exception as e:
        print(f"❌ Error during test: {e}")
        import traceback
        traceback.print_exc()

async def test_recommendation_service():
    """Test the recommendation service with phone number"""
    
    print("\n🧠 Testing recommendation service with phone number...")
    
    try:
        from ml.recommendation_service import recommendation_service
        
        phone_number = "5863501415"
        
        # Test order history retrieval through recommendation service
        order_history = recommendation_service.get_customer_order_history(phone_number)
        print(f"📊 Recommendation service found {len(order_history)} order items")
        
        # Test getting recommendations
        recommendations = recommendation_service.get_recommendations(phone_number, top_k=3)
        print(f"🎯 Generated {len(recommendations)} recommendations:")
        
        for i, rec in enumerate(recommendations):
            print(f"   {i+1}. {rec['name']} - ${rec['price']} (Score: {rec['similarity_score']:.3f})")
            
    except Exception as e:
        print(f"❌ Error testing recommendation service: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    print("🧪 Starting Phone Number Lookup Test")
    print("=" * 50)
    
    asyncio.run(test_phone_lookup())
    asyncio.run(test_recommendation_service())
    
    print("=" * 50)
    print("✅ Test completed!") 