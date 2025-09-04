// Environment configuration for the kiosk app

export const config = {
  // ML API Configuration
  ML_API_URL: process.env.EXPO_PUBLIC_ML_API_URL,
  
  // Supabase Configuration - Using actual credentials from supabase.ts
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  
  // Payment Configuration
  PAYMENT_INTENT_URL: process.env.EXPO_PUBLIC_PAYMENT_INTENT_URL,
  PUBLIC_PAYMENT_BASE_URL: process.env.EXPO_PUBLIC_PAYMENT_BASE_URL,


  // App Configuration
  APP_NAME: 'Zorgo Kiosk',
  VERSION: '1.0.0',
  
  // ML Settings
  DEFAULT_RECOMMENDATIONS_LIMIT: 15,
  MIN_SWIPES_REQUIRED: 5,
  MAX_SWIPES_ALLOWED: 10,
}; 