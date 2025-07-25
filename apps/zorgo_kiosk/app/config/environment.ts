// Environment configuration for the kiosk app

export const config = {
  // ML API Configuration
  ML_API_URL: process.env.EXPO_PUBLIC_ML_API_URL || 'https://python-ml-api-staging.up.railway.app',
  
  // Supabase Configuration - Using actual credentials from supabase.ts
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://qjlxxwvzvowwuafdxzdx.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqbHh4d3Z6dm93d3VhZmR4emR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI4MTY4ODMsImV4cCI6MjA2ODM5Mjg4M30.jplTvtUtKSSFonYk8FejvIyfzpR6ixSTy769sLB0BKw',
  
  // App Configuration
  APP_NAME: 'Zorgo Kiosk',
  VERSION: '1.0.0',
  
  // ML Settings
  DEFAULT_RECOMMENDATIONS_LIMIT: 15,
  MIN_SWIPES_REQUIRED: 5,
  MAX_SWIPES_ALLOWED: 10,
}; 