export const config = {
  // Supabase Configuration - Using actual credentials from supabase.ts
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://qjlxxwvzvowwuafdxzdx.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqbHh4d3Z6dm93d3VhZmR4emR4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1MjgxNjg4MywiZXhwIjoyMDY4MzkyODgzfQ.dWuCJM8dsempjWopZ0ChQscRzIRCNzH6e_iyBZLZMTo',

  // Stripe Configuration
  STRIPE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
  STRIPE_MERCHANT_ID: process.env.EXPO_PUBLIC_STRIPE_MERCHANT_ID || '',

  // App Configuration
  APP_NAME: 'Zorgo POS',
  VERSION: '1.0.0',

  // Device Configuration
  DEVICE_ID: process.env.EXPO_PUBLIC_DEVICE_ID || 'kiosk_dev_001', // Should be unique per kiosk
}; 