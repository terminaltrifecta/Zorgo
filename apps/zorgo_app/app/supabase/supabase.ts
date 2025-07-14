import { createClient, SupabaseClientOptions } from "@supabase/supabase-js";
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const supabaseUrl = "https://dhnpoxorllfdobwftkyb.supabase.co";
const publicKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";
//"http://127.0.0.1:54321";
//"https://dhnpoxorllfdobwftkyb.supabase.co";
//"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";

// Custom storage implementation that works on both web and mobile
const customStorage = {
  getItem: async (key: string) => {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          const item = window.localStorage.getItem(key);
          console.log(`Storage GET ${key}:`, item ? 'found' : 'not found');
          return item;
        }
        return null;
      } else {
        // Use expo-secure-store for mobile
        const item = await SecureStore.getItemAsync(key);
        console.log(`Storage GET ${key}:`, item ? 'found' : 'not found');
        return item;
      }
    } catch (error) {
      console.error('Storage getItem error:', error);
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
          console.log(`Storage SET ${key}:`, 'success');
        }
      } else {
        // Use expo-secure-store for mobile
        await SecureStore.setItemAsync(key, value);
        console.log(`Storage SET ${key}:`, 'success');
      }
    } catch (error) {
      console.error('Storage setItem error:', error);
    }
  },
  removeItem: async (key: string) => {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
          console.log(`Storage REMOVE ${key}:`, 'success');
        }
      } else {
        // Use expo-secure-store for mobile
        await SecureStore.deleteItemAsync(key);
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
    detectSessionInUrl: Platform.OS === 'web',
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
