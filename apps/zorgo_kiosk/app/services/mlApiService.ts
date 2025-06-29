import { createClient } from '@supabase/supabase-js';
import { config } from '../config/environment';

// Regular Supabase client for general operations (read-only)
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);

const ML_API_BASE_URL = config.ML_API_URL;

export interface User {
  customer_id: number;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone_number: number;
  points: number;
}

export interface MLRecommendation {
  item_id: string | number;
  score: number;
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

// Look up user by phone number using regular client (read-only)
export async function lookupUserByPhone(phoneNumber: string): Promise<User | null> {
  try {
    const phoneAsNumber = parseInt(phoneNumber, 10);
    
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('phone_number', phoneAsNumber)
      .maybeSingle();
    
    if (error) {
      console.error('Error looking up user:', error);
      return null;
    }
    
    return data;
  } catch (error) {
    console.error('Error in lookupUserByPhone:', error);
    return null;
  }
}

// Create user via ML API backend (secure)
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

// ML API interactions
export const getRecommendations = async (user: User, limit: number = 10): Promise<MLRecommendationResponse> => {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v1/recommendations/${user.customer_id}?limit=${limit}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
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

export const recordSwipe = async (user: User, itemId: number, action: 'like' | 'dislike'): Promise<void> => {
  try {
    const swipeData: SwipeData = {
      user_id: user.customer_id.toString(),
      item_id: itemId,
      action: action
    };

    const response = await fetch(`${ML_API_BASE_URL}/api/v1/recommendations/swipe`, {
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

// Get item details using existing items table
export const getItemDetails = async (itemIds: (string | number)[]): Promise<any[]> => {
  try {
    const { data, error } = await supabase
      .from('items')
      .select(`
        item_id, 
        name, 
        price, 
        ingredients,
        category_id,
        franchise_id
      `)
      .in('item_id', itemIds)
      .eq('status_id', 1); // Only available items

    if (error) throw error;
    
    // Transform the data to match expected format
    return (data || []).map(item => ({
      ...item,
      image: [`https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3`], // Default food image
      ingredients: Array.isArray(item.ingredients) ? item.ingredients : [item.ingredients]
    }));
  } catch (error) {
    console.error('Error getting item details:', error);
    throw error;
  }
}; 