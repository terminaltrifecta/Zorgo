export const config = {
  // Supabase Configuration - Using actual credentials from supabase.ts
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://dhnpoxorllfdobwftkyb.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI',

  // url and key need to be changed to main branch once we switch

  // App Configuration
  APP_NAME: 'Zorgo POS',
  VERSION: '1.0.0',
}; 