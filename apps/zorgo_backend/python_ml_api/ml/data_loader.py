# apps/python_ml_api/ml/data_loader.py
import pandas as pd
from app.core.supabase_client import get_supabase_client # Adjust import if structure changes
from app.core.config import settings
import time

def fetch_all_items_with_ingredients() -> list[dict]:
    """
    Fetches all items with their ID, name, and ingredients list from Supabase.
    """
    print("Fetching item data from Supabase...")
    supabase = get_supabase_client()
    if not supabase:
        print("Supabase client not available. Cannot fetch items.")
        return []

    try:
        # Assuming your items table has 'id', 'name', and 'ingredients' (JSON array)
        response = supabase.table('items').select('id, name, ingredients').execute()
        if response.data:
            print(f"Successfully fetched {len(response.data)} items.")
            return response.data
        else:
            print(f"No data returned or error fetching items: {response.error}")
            return []
    except Exception as e:
        print(f"An exception occurred while fetching items: {e}")
        return []

def fetch_user_order_history() -> pd.DataFrame:
    """
    Fetches user order history.
    Connects 'orders' (for user_id) with 'ordered_items' (for item_id).
    Returns a DataFrame with 'user_id' and 'item_id'.
    """
    print("Fetching user order history from Supabase...")
    supabase = get_supabase_client()
    if not supabase:
        print("Supabase client not available. Cannot fetch order history.")
        return pd.DataFrame(columns=['user_id', 'item_id'])

    all_ordered_items_data = []
    try:
        # Fetch all orders to get user_id associated with order_id
        # Assuming 'orders' table has 'id' (as order_id) and 'user_id'
        # Adjust 'user_id' column name if it's different (e.g., 'customer_id')
        orders_response = supabase.table('orders').select('id, user_id').execute()
        if not orders_response.data:
            print(f"No orders found or error fetching orders: {orders_response.error}")
            return pd.DataFrame(columns=['user_id', 'item_id'])
        
        # Create a mapping from order_id to user_id
        order_to_user_map = {order['id']: order['user_id'] for order in orders_response.data if order.get('user_id')}
        if not order_to_user_map:
            print("No orders with user_ids found. Cannot map order history.")
            return pd.DataFrame(columns=['user_id', 'item_id'])

        # Fetch all ordered_items
        # Assuming 'ordered_items' table has 'order_id' and 'item_id'
        # You might need to fetch in chunks if this table is very large
        ordered_items_response = supabase.table('ordered_items').select('order_id, item_id').execute()
        
        if ordered_items_response.data:
            for ordered_item in ordered_items_response.data:
                order_id = ordered_item.get('order_id')
                item_id = ordered_item.get('item_id')
                user_id = order_to_user_map.get(order_id)

                if user_id and item_id: # Ensure we have both user and item
                    all_ordered_items_data.append({'user_id': user_id, 'item_id': item_id})
            print(f"Successfully fetched and processed {len(all_ordered_items_data)} ordered item entries.")
        else:
            print(f"No data returned or error fetching ordered_items: {ordered_items_response.error}")
            
    except Exception as e:
        print(f"An exception occurred while fetching order history: {e}")

    if not all_ordered_items_data:
        return pd.DataFrame(columns=['user_id', 'item_id'])
        
    return pd.DataFrame(all_ordered_items_data)


if __name__ == '__main__':
    # This part is for testing the data loading functions directly.
    # Make sure your .env file is correctly set up in the parent directory.
    print("Testing data loader...")
    
    # Test fetching items
    items = fetch_all_items_with_ingredients()
    if items:
        print(f"\nFetched {len(items)} items. First 3:")
        for item in items[:3]:
            print(item)
    else:
        print("\nNo items fetched or an error occurred.")

    # Test fetching order history
    orders_df = fetch_user_order_history()
    if not orders_df.empty:
        print(f"\nFetched order history for {orders_df['user_id'].nunique()} users. Shape: {orders_df.shape}. Head:")
        print(orders_df.head())
    else:
        print("\nNo order history fetched or an error occurred.")