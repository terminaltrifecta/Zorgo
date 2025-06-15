import { createClient, SupabaseClientOptions } from "@supabase/supabase-js";

const supabaseUrl = "https://dhnpoxorllfdobwftkyb.supabase.co";
const publicKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";

// Custom storage implementation to ensure persistence works
const customStorage = {
  getItem: (key: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const item = window.localStorage.getItem(key);
        console.log(`Storage GET ${key}:`, item ? 'found' : 'not found');
        return item;
      }
      return null;
    } catch (error) {
      console.error('Storage getItem error:', error);
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        console.log(`Storage SET ${key}:`, 'success');
      }
    } catch (error) {
      console.error('Storage setItem error:', error);
    }
  },
  removeItem: (key: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        console.log(`Storage REMOVE ${key}:`, 'success');
      }
    } catch (error) {
      console.error('Storage removeItem error:', error);
    }
  },
};

let supabaseOptions: SupabaseClientOptions<"public"> = {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: customStorage,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
  global: {
    headers: {
      'X-Client-Info': 'zorgo-app',
    },
  },
};

export const supabase = createClient(supabaseUrl, publicKey, supabaseOptions);
