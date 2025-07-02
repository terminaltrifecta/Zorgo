// Environment configuration for the kiosk app

export const config = {
  // ML API Configuration
  ML_API_URL: process.env.EXPO_PUBLIC_ML_API_URL || 'https://pythonmlapi-production.up.railway.app',
  
  // Supabase Configuration - Using actual credentials from supabase.ts
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://dhnpoxorllfdobwftkyb.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI',
  
  // App Configuration
  APP_NAME: 'Zorgo Kiosk',
  VERSION: '1.0.0',
  
  // ML Settings
  DEFAULT_RECOMMENDATIONS_LIMIT: 15,
  MIN_SWIPES_REQUIRED: 5,
  MAX_SWIPES_ALLOWED: 10,
}; 