export const config = {
  // Supabase Configuration - Using actual credentials from supabase.ts
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://qjlxxwvzvowwuafdxzdx.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqbHh4d3Z6dm93d3VhZmR4emR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI4MTY4ODMsImV4cCI6MjA2ODM5Mjg4M30.jplTvtUtKSSFonYk8FejvIyfzpR6ixSTy769sLB0BKw',

// url and key need to be changed to main branch once we switch

  // App Configuration
  APP_NAME: 'Zorgo POS',
  VERSION: '1.0.0',
}; 