# apps/python_ml_api/app/core/supabase_client.py
from supabase import create_client, Client
from .config import settings

supabase_client: Client | None = None

def get_supabase_client() -> Client:

    #Initializes and returns the Supabase client.
    #Caches the client instance for reuse.

    global supabase_client
    if supabase_client is None:
        if settings.SUPABASE_URL and settings.SUPABASE_KEY:
            try:
                supabase_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
                print("Supabase client initialized successfully.")
            except Exception as e:
                print(f"Error initializing Supabase client: {e}")
                return None # type: ignore
        else:
            print("Supabase URL or Key not configured. Supabase client not initialized.")
            return None # type: ignore
            
    return supabase_client

# Example of how to use it so we understand how to call supabase shit in python
# async def example_fetch():
#     client = get_supabase_client()
#     if client:
#         response = await client.table('items').select('id, name').limit(5).execute()
#         if response.data:
#             print(response.data)
#         else:
#             print("Error fetching:", response.error)
