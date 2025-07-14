import { createClient } from '@supabase/supabase-js';
import { config } from '../config/environment';

// Regular Supabase client for general operations (read-only)
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);

const ML_API_BASE_URL = config.ML_API_URL;

export interface User {
  user_id: string;
  phone_number: string;
  recommendations?: RecommendedItem[];
  cache_status?: 'hit' | 'miss' | 'fallback';
}

export interface MLRecommendation {
  item_id: string | number;
  score: number;
  action: 'like' | 'dislike';
}

export interface MLRecommendationResponse {
  user_id: string;
  recommendations: MLRecommendation[];
}

export interface SwipeData {
  user_id: string;
  item_id: number;
  action: 'like' | 'dislike';
}

export interface RecommendedItem {
  item_id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  image_url?: string;
  is_available: boolean;
  nutritional_info?: any;
  recommendation_score: number;
}

export interface TinderSwipeData {
  item_id: number;
  item_name: string;
  ingredients: string[];
  liked: boolean;
  context?: {
    mood_score?: number;
    health_conscious?: number;
    social_dining?: number;
    time_constraint?: number;
  };
}

// Initialize user with phone number and get recommendations - ENHANCED VERSION
export async function initializeUser(phoneNumber: string, franchiseId: number = 1): Promise<User | null> {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/phone/initialize-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ phone_number: phoneNumber }),
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || "Failed to initialize user");
    }
    
    const data = await response.json();
    console.log('User initialized:', data);
    
    // Get recommendations immediately for kiosk
    let recommendations: RecommendedItem[] = [];
    let cacheStatus: 'hit' | 'miss' | 'fallback' = 'fallback';
    
    try {
      recommendations = await getRecommendedItems(phoneNumber, franchiseId, 6);
      cacheStatus = 'hit'; // If we got recommendations, assume cache or ML worked
      console.log(`Got ${recommendations.length} recommendations for user`);
    } catch (recError) {
      console.warn('Could not get recommendations during initialization:', recError);
      // Continue without recommendations - kiosk will show default menu
    }
    
    return {
      user_id: data.user_id,
      phone_number: data.phone_number,
      recommendations,
      cache_status: cacheStatus,
    };

  } catch (error) {
    console.error('Error in initializeUser:', error);
    return null;
  }
}

// Look up user by phone number using the ML API (DEPRECATED - use initializeUser)
export async function lookupUserByPhone(phoneNumber: string, franchiseId: number = 1): Promise<User | null> {
  return await initializeUser(phoneNumber, franchiseId);
}

// Create user via ML API backend (secure) - THIS IS NOW DEPRECATED by lookupUserByPhone
export async function createUser(phoneNumber: string, firstName?: string, lastName?: string): Promise<User> {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v1/customers/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone_number: phoneNumber,
        first_name: firstName || null,
        last_name: lastName || null,
      }),
    });

    if (!response.ok) {
      throw new Error(`ML API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error in createUser:', error);
    throw error;
  }
}

// Process Tinder Swipe interactions - NEW VERSION
export const processTinderSwipe = async (
  phoneNumber: string, 
  franchiseId: number,
  swipeData: TinderSwipeData[]
): Promise<any> => {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/phone/tinder-swipe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone_number: phoneNumber,
        franchise_id: franchiseId,
        swipe_data: swipeData
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || `ML API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Tinder swipe processed:', result);
    return result;
  } catch (error) {
    console.error('Error processing tinder swipe:', error);
    throw error;
  }
};

// Get recommended items with full details - NEW VERSION
export const getRecommendedItems = async (
  phoneNumber: string, 
  franchiseId: number, 
  limit: number = 10,
  excludeItems: number[] = []
): Promise<RecommendedItem[]> => {
  try {
    // Definitive fix: Ensure franchiseId is always a number before the API call
    const numericFranchiseId = typeof franchiseId === 'string'
      ? parseInt(franchiseId, 10)
      : franchiseId;

    if (isNaN(numericFranchiseId)) {
      throw new Error(`Invalid franchiseId provided: ${franchiseId}`);
    }

    const response = await fetch(`${ML_API_BASE_URL}/api/v2/phone/get-recommended-items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone_number: phoneNumber,
        franchise_id: numericFranchiseId, // Use the corrected numeric ID
        top_k: limit,
        exclude_items: excludeItems
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || `ML API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log('Got recommended items:', data);
    return data.recommended_items || [];
  } catch (error) {
    console.error('Error getting recommended items:', error);
    throw error;
  }
};

// LEGACY FUNCTIONS - Kept for backward compatibility
export const getRecommendations = async (userId: string, limit: number = 10): Promise<MLRecommendationResponse> => {
  // This is a legacy function - use getRecommendedItems instead
  console.warn('getRecommendations is deprecated. Use getRecommendedItems instead.');
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/recommendations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_id: userId, top_k: limit, franchise_id: 1 }),
    });

    if (!response.ok) {
      throw new Error(`ML API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error getting recommendations:', error);
    throw error;
  }
};

export const recordSwipe = async (userId: string, itemId: number, liked: boolean): Promise<void> => {
  // This is a legacy function - use processTinderSwipe instead
  console.warn('recordSwipe is deprecated. Use processTinderSwipe instead.');
  try {
    const swipeData = {
      user_id: userId,
      item_id: itemId,
      liked: liked
    };

    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(swipeData),
    });

    if (!response.ok) {
      throw new Error(`ML API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Swipe recorded:', result);
  } catch (error) {
    console.error('Error recording swipe:', error);
    throw error;
  }
};

// Get item details using staging items table
export const getItemDetails = async (itemIds: (string | number)[]): Promise<any[]> => {
  try {
    // Query staging schema items joined with base_items for franchise info
    const { data, error } = await supabase
      .schema('staging')
      .from('items')
      .select(`
        item_id, 
        name, 
        price, 
        status_id,
        base_items!inner(
          franchise_id,
          category_id
        )
      `)
      .in('item_id', itemIds)
      .eq('status_id', 1); // Only available items

    if (error) throw error;
    
    // Transform the data to match expected format
    return (data || []).map(item => ({
      item_id: item.item_id,
      name: item.name,
      price: item.price / 100, // Convert from cents to dollars
      ingredients: ['fresh ingredients'], // Staging schema doesn't have ingredients field
      category_id: item.base_items?.[0]?.category_id,
      franchise_id: item.base_items?.[0]?.franchise_id,
      image: [`https://placehold.co/400x300?text=${encodeURIComponent(item.name)}`] // Placeholder image
    }));
  } catch (error) {
    console.error('Error getting item details from staging:', error);
    throw error;
  }
}; 