/**
 * V2 ML API Service for Zorgo Kiosk
 * Uses the new unified dual-ML system with live Supabase data
 * Enhanced with chemical ML + taste personality clustering
 */

import { config } from '../config/environment';
const ML_API_BASE_URL = config.ML_API_URL;

export interface User {
  customer_id: number;
  first_name?: string;
  last_name?: string;
  phone?: string;
}

export interface SwipeContext {
  mood_score?: number;      // 0.0-1.0
  health_conscious?: number; // 0.0-1.0  
  social_dining?: number;   // 0.0-1.0
  time_constraint?: number; // 0.0-1.0
}

export interface V2Recommendation {
  item_id: number;
  name: string;
  price: number;
  final_score: number;
  ingredient_score: number;
  chemical_score: number;
  validation: 'dual' | 'ingredient_only';
  confidence: number;
  chemical_profile: boolean;
}

export interface V2RecommendationResponse {
  recommendations: V2Recommendation[];
  active_personality: {
    name: string;
    description: string;
    confidence: number;
  };
  metadata: {
    processing_time_seconds: number;
    ingredient_recs_count: number;
    chemical_profiles_used: number;
    total_personalities: number;
  };
}

export interface PersonalityInsight {
  name: string;
  description: string;
  confidence: number;
  interaction_count: number;
  last_active: string | null;
}

/**
 * Enhanced V2 swipe recording with context awareness and personality clustering
 */
export const recordV2Swipe = async (
  user: User, 
  itemId: number, 
  liked: boolean, 
  context?: SwipeContext
): Promise<any> => {
  try {
    // Auto-generate context if not provided
    const currentHour = new Date().getHours();
    const autoContext: SwipeContext = {
      mood_score: 0.7, // Default positive mood
      health_conscious: currentHour < 12 ? 0.7 : 0.5, // More health-conscious in morning
      social_dining: 0.1, // Usually solo on kiosk
      time_constraint: 0.6, // Moderate time pressure
      ...context // Override with provided context
    };

    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: user.customer_id.toString(),
        item_id: itemId,
        liked: liked,
        context: autoContext
      }),
    });

    if (!response.ok) {
      throw new Error(`V2 ML API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log(`🧬 V2 Swipe recorded: ${liked ? 'LIKED' : 'DISLIKED'} item ${itemId} with personality clustering`);
    return result;
  } catch (error) {
    console.error('Error recording V2 swipe:', error);
    throw error;
  }
};

/**
 * Get swipe-optimized recommendations using V2 unified ML
 */
export const getV2SwipeRecommendations = async (
  user: User,
  excludeItems?: number[],
  context?: SwipeContext,
  topK: number = 15
): Promise<V2RecommendationResponse> => {
  try {
    const currentHour = new Date().getHours();
    const autoContext: SwipeContext = {
      mood_score: 0.7,
      health_conscious: currentHour < 12 ? 0.7 : 0.5,
      social_dining: 0.1,
      time_constraint: 0.6,
      ...context
    };

    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/recommendations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: user.customer_id.toString(),
        context: autoContext,
        exclude_items: excludeItems || [],
        top_k: topK
      }),
    });

    if (!response.ok) {
      throw new Error(`V2 ML API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log(`🧬 V2 Swipe recommendations: ${result.recommendations.length} items with ${result.active_personality.name} personality`);
    return result;
  } catch (error) {
    console.error('Error getting V2 swipe recommendations:', error);
    throw error;
  }
};

/**
 * Record user feedback (swipe or order) with context
 */
export const recordUserFeedback = async (
  user: User, 
  itemId: number, 
  liked: boolean, 
  context?: SwipeContext
): Promise<any> => {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: user.customer_id.toString(),
        item_id: itemId,
        liked: liked,
        context: context || {}
      }),
    });

    if (!response.ok) {
      throw new Error(`V2 ML API error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error recording V2 feedback:', error);
    throw error;
  }
};

/**
 * Get unified dual-ML recommendations with personality clustering
 */
export const getUnifiedRecommendations = async (
  user: User,
  context?: SwipeContext,
  excludeItems?: number[],
  topK: number = 10
): Promise<V2RecommendationResponse> => {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/recommendations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: user.customer_id.toString(),
        context: context || {},
        exclude_items: excludeItems || [],
        top_k: topK
      }),
    });

    if (!response.ok) {
      throw new Error(`V2 ML API error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error getting V2 recommendations:', error);
    throw error;
  }
};

/**
 * Get user's taste personality insights
 */
export const getPersonalityInsights = async (user: User): Promise<{
  personalities: PersonalityInsight[];
  total_interactions: number;
  clustering_enabled: boolean;
}> => {
  try {
    const response = await fetch(
      `${ML_API_BASE_URL}/api/v2/unified-ml/personalities/${user.customer_id}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`V2 ML API error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error getting personality insights:', error);
    throw error;
  }
};

/**
 * Get system health and Supabase connection status
 */
export const getSystemHealth = async (): Promise<any> => {
  try {
    const response = await fetch(`${ML_API_BASE_URL}/api/v2/unified-ml/health`);
    
    if (!response.ok) {
      throw new Error(`Health check failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error checking system health:', error);
    throw error;
  }
};

/**
 * Simulate user journey for testing
 */
export const simulateUserJourney = async (
  user: User, 
  numInteractions: number = 30
): Promise<any> => {
  try {
    const response = await fetch(
      `${ML_API_BASE_URL}/api/v2/unified-ml/simulate-user-journey?user_id=${user.customer_id}&num_interactions=${numInteractions}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Simulation failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error simulating user journey:', error);
    throw error;
  }
};

/**
 * Helper: Generate context based on time of day and mood
 */
export const generateContext = (
  moodScore: number = 0.7,
  isHealthMode: boolean = false,
  isSocialDining: boolean = false
): SwipeContext => {
  const now = new Date();
  const hour = now.getHours();
  
  return {
    mood_score: moodScore,
    health_conscious: isHealthMode ? 0.9 : hour < 10 ? 0.7 : 0.5, // Higher health consciousness in morning
    social_dining: isSocialDining ? 0.8 : 0.1,
    time_constraint: hour >= 12 && hour <= 14 ? 0.3 : 0.7 // Rushed during lunch hour
  };
};

/**
 * Helper: Get context-aware recommendations for different scenarios
 */
export const getContextualRecommendations = async (
  user: User,
  scenario: 'morning_healthy' | 'lunch_quick' | 'dinner_social' | 'comfort_food' | 'general',
  excludeItems?: number[]
): Promise<V2RecommendationResponse> => {
  let context: SwipeContext;
  
  switch (scenario) {
    case 'morning_healthy':
      context = generateContext(0.8, true, false);
      break;
    case 'lunch_quick':
      context = generateContext(0.6, false, false);
      context.time_constraint = 0.2; // Very rushed
      break;
    case 'dinner_social':
      context = generateContext(0.7, false, true);
      break;
    case 'comfort_food':
      context = generateContext(0.4, false, false);
      context.health_conscious = 0.2; // Low health focus
      break;
    default:
      context = generateContext();
  }
  
  return getUnifiedRecommendations(user, context, excludeItems, 8);
}; 