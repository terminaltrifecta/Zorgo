import { createClient } from '@supabase/supabase-js';
import { config } from '../config/environment';

// Regular Supabase client for general operations (read-only)
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);

const ML_API_BASE_URL = config.ML_API_URL;

export interface User {
  user_id: string;
  phone_number: string;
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

// Look up user by phone number using the ML API
export async function lookupUserByPhone(phoneNumber: string): Promise<User | null> {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/phone/get-or-create-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ phone_number: phoneNumber }),
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || "Failed to lookup or create user");
    }
    
    const data = await response.json();
    // The endpoint returns more data, but we only need the user_id and phone
    return {
      user_id: data.user_id,
      phone_number: data.phone_number,
    };

  } catch (error) {
    console.error('Error in lookupUserByPhone:', error);
    return null;
  }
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

// ML API interactions
export const getRecommendations = async (userId: string, limit: number = 10): Promise<MLRecommendationResponse> => {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/recommendations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_id: userId, top_k: limit, franchise_id: 1 }), // Assuming franchise_id 1 for now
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
      image: [`https://placehold.co/400x300?text=${encodeURIComponent(item.name)}`], // Placeholder image when no photo
      ingredients: Array.isArray(item.ingredients) ? item.ingredients : [item.ingredients]
    }));
  } catch (error) {
    console.error('Error getting item details:', error);
    throw error;
  }
}; 