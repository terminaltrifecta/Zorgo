import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export function capitalizeWords(str: string): string {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatPhoneNumber(phoneNumber: number): string {
  const phoneNumberString = phoneNumber.toString();
  const cleaned = ("" + phoneNumberString).replace(/\D/g, "");

  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);

  if (match) {
    return "(" + match[1] + ") " + match[2] + "-" + match[3];
  }

  return cleaned;
}

// Secure storage utilities
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          const item = window.localStorage.getItem(key);
          console.log(`SecureStorage GET ${key}:`, item ? 'found' : 'not found');
          return item;
        }
        return null;
      } else {
        const item = await SecureStore.getItemAsync(key);
        console.log(`SecureStorage GET ${key}:`, item ? 'found' : 'not found');
        return item;
      }
    } catch (error) {
      console.error(`SecureStorage getItem error for ${key}:`, error);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
          console.log(`SecureStorage SET ${key}:`, 'success');
        }
      } else {
        await SecureStore.setItemAsync(key, value);
        console.log(`SecureStorage SET ${key}:`, 'success');
      }
    } catch (error) {
      console.error(`SecureStorage setItem error for ${key}:`, error);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
          console.log(`SecureStorage REMOVE ${key}:`, 'success');
        }
      } else {
        await SecureStore.deleteItemAsync(key);
        console.log(`SecureStorage REMOVE ${key}:`, 'success');
      }
    } catch (error) {
      console.error(`SecureStorage removeItem error for ${key}:`, error);
    }
  }
};

// Storage keys
export const STORAGE_KEYS = {
  SELECTED_LOCATION: 'zorgo_selected_location',
  SELECTED_PRINTER: 'zorgo_selected_printer',
};
