import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { supabase } from './supabase';
import { useRestaurantStore } from '../store/restaurantStore';
import type {
  RestaurantData,
  OperatingHours,
  StorageOptions,
  StorageResult,
  KioskError
} from '../types/kiosk';
import { config } from '../config/environment';

// Storage keys
const STORAGE_KEYS = {
  RESTAURANT_DATA: 'kiosk_restaurant_data',
  RESTAURANT_DATA_BACKUP: 'kiosk_restaurant_data_backup',
  LAST_FETCH_TIME: 'kiosk_last_fetch_time',
};

// Data refresh threshold (24 hours)
const DATA_REFRESH_THRESHOLD = 24 * 60 * 60 * 1000;

export class RestaurantDataManager {
  private static instance: RestaurantDataManager;
  private restaurantData: RestaurantData | null = null;
  private isInitialized: boolean = false;

  private constructor() {}

  public static getInstance(): RestaurantDataManager {
    if (!RestaurantDataManager.instance) {
      RestaurantDataManager.instance = new RestaurantDataManager();
    }
    return RestaurantDataManager.instance;
  }

  /**
   * Initialize the manager and load existing data
   */
  public async initialize(): Promise<void> {
    try {
      console.log('[RestaurantDataManager] Initializing...');

      // Load existing data from storage
      const existingData = await this.loadRestaurantData();

      if (existingData) {
        this.restaurantData = existingData;

        // Update Zustand store
        useRestaurantStore.getState().setRestaurantData(existingData);

        console.log('[RestaurantDataManager] Loaded existing restaurant data:', existingData.restaurantName);

        // Check if data needs refresh
        if (await this.shouldRefreshData()) {
          console.log('[RestaurantDataManager] Data is stale, refreshing...');
          await this.refreshDataIfStale();
        }
      } else {
        console.log('[RestaurantDataManager] No existing data found, fetching fresh data...');
        await this.fetchAndSaveRestaurantData();
      }

      this.isInitialized = true;
      console.log('[RestaurantDataManager] Initialization complete');
    } catch (error) {
      console.error('[RestaurantDataManager] Initialization failed:', error);
      throw new Error(`Failed to initialize RestaurantDataManager: ${error}`);
    }
  }

  /**
   * Fetch restaurant data from database
   */
  public async fetchRestaurantData(): Promise<RestaurantData> {
    try {
      console.log('[RestaurantDataManager] Fetching restaurant data from database...');

      // Hardcode location_id = 1 for now (future: location selector)
      const LOCATION_ID = 1;

      const { data: location, error } = await supabase
        .from('locations')
        .select(`
          location_id, name, address, franchise_id,
          monday_open, monday_close, tuesday_open, tuesday_close,
          wednesday_open, wednesday_close, thursday_open, thursday_close,
          friday_open, friday_close, saturday_open, saturday_close,
          force_close, stripe_account_id, stripe_location_id,
          franchises(franchise_id, name, manager_id)
        `)
        .eq('location_id', LOCATION_ID)
        .single();

      if (error || !location) {
        throw new Error(`Location ${LOCATION_ID} not found: ${error?.message || 'No data returned'}`);
      }

      // Transform database response to our RestaurantData interface
      const restaurantData: RestaurantData = {
        franchiseId: location.franchise_id.toString(),
        locationId: location.location_id.toString(),
        kioskId: config.DEVICE_ID, // Use configured device ID instead of generating random one
        restaurantName: location.franchises.name,
        timezone: 'America/New_York', // TODO: add timezone to locations table
        operatingHours: this.parseOperatingHours(location),
        lastUpdated: new Date(),
      };

      console.log('[RestaurantDataManager] Restaurant data fetched successfully:', restaurantData.restaurantName);
      return restaurantData;
    } catch (error) {
      console.error('[RestaurantDataManager] Failed to fetch restaurant data:', error);

      // Return fallback data if API is unavailable
      console.log('[RestaurantDataManager] Using fallback restaurant data');
      return this.getFallbackRestaurantData();
    }
  }

  /**
   * Save restaurant data to multiple storage locations
   */
  public async saveRestaurantData(data: RestaurantData): Promise<void> {
    try {
      console.log('[RestaurantDataManager] Saving restaurant data...');

      const dataString = JSON.stringify(data);

      // Save to primary storage (AsyncStorage)
      await AsyncStorage.setItem(STORAGE_KEYS.RESTAURANT_DATA, dataString);

      // Save to backup storage (SecureStore for sensitive data)
      await SecureStore.setItemAsync(STORAGE_KEYS.RESTAURANT_DATA_BACKUP, dataString);

      // Update last fetch time
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_FETCH_TIME, Date.now().toString());

      this.restaurantData = data;

      // Update Zustand store
      useRestaurantStore.getState().setRestaurantData(data);

      console.log('[RestaurantDataManager] Restaurant data saved successfully');
    } catch (error) {
      console.error('[RestaurantDataManager] Failed to save restaurant data:', error);
      throw new Error(`Failed to save restaurant data: ${error}`);
    }
  }

  /**
   * Load restaurant data from storage
   */
  public async loadRestaurantData(): Promise<RestaurantData | null> {
    try {
      console.log('[RestaurantDataManager] Loading restaurant data from storage...');

      // Try primary storage first
      let dataString = await AsyncStorage.getItem(STORAGE_KEYS.RESTAURANT_DATA);

      if (!dataString) {
        // Fallback to backup storage
        console.log('[RestaurantDataManager] Primary storage empty, trying backup...');
        dataString = await SecureStore.getItemAsync(STORAGE_KEYS.RESTAURANT_DATA_BACKUP);
      }

      if (!dataString) {
        console.log('[RestaurantDataManager] No stored data found');
        return null;
      }

      const data = JSON.parse(dataString) as RestaurantData;

      // Validate data integrity
      if (this.validateDataIntegrity(data)) {
        console.log('[RestaurantDataManager] Loaded valid restaurant data');
        return {
          ...data,
          lastUpdated: new Date(data.lastUpdated), // Ensure Date object
        };
      } else {
        console.warn('[RestaurantDataManager] Stored data failed validation, discarding');
        await this.clearStoredData();
        return null;
      }
    } catch (error) {
      console.error('[RestaurantDataManager] Failed to load restaurant data:', error);
      return null;
    }
  }

  /**
   * Validate the integrity of restaurant data
   */
  public validateDataIntegrity(data: any): boolean {
    try {
      if (!data || typeof data !== 'object') return false;

      const requiredFields = ['franchiseId', 'locationId', 'kioskId', 'restaurantName'];
      for (const field of requiredFields) {
        if (!data[field] || typeof data[field] !== 'string') {
          console.warn(`[RestaurantDataManager] Missing or invalid field: ${field}`);
          return false;
        }
      }

      // Validate operating hours structure
      if (data.operatingHours && typeof data.operatingHours === 'object') {
        const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        for (const day of days) {
          const dayHours = data.operatingHours[day];
          if (!dayHours || typeof dayHours !== 'object') return false;
          if (typeof dayHours.open !== 'string' || typeof dayHours.close !== 'string') return false;
          if (typeof dayHours.isClosed !== 'boolean') return false;
        }
      }

      return true;
    } catch (error) {
      console.error('[RestaurantDataManager] Data validation error:', error);
      return false;
    }
  }

  /**
   * Check if data needs refreshing
   */
  public async shouldRefreshData(): Promise<boolean> {
    try {
      const lastFetchTime = await AsyncStorage.getItem(STORAGE_KEYS.LAST_FETCH_TIME);
      if (!lastFetchTime) return true;

      const timeSinceLastFetch = Date.now() - parseInt(lastFetchTime, 10);
      return timeSinceLastFetch > DATA_REFRESH_THRESHOLD;
    } catch (error) {
      console.error('[RestaurantDataManager] Error checking refresh status:', error);
      return true; // Default to refresh if we can't determine
    }
  }

  /**
   * Refresh data if it's stale
   */
  public async refreshDataIfStale(): Promise<void> {
    try {
      if (await this.shouldRefreshData()) {
        console.log('[RestaurantDataManager] Refreshing stale data...');
        const freshData = await this.fetchRestaurantData();
        await this.saveRestaurantData(freshData);
      }
    } catch (error) {
      console.warn('[RestaurantDataManager] Failed to refresh data, using existing data:', error);
      // Don't throw here - we can continue with existing data
    }
  }

  /**
   * Get current restaurant data
   */
  public getRestaurantData(): RestaurantData | null {
    if (!this.isInitialized) {
      console.warn('[RestaurantDataManager] Manager not initialized, call initialize() first');
      return null;
    }
    return this.restaurantData;
  }

  /**
   * Fetch and save restaurant data (convenience method)
   */
  public async fetchAndSaveRestaurantData(): Promise<RestaurantData> {
    try {
      const data = await this.fetchRestaurantData();
      await this.saveRestaurantData(data);
      return data;
    } catch (error) {
      console.error('[RestaurantDataManager] Failed to fetch and save restaurant data:', error);
      throw error;
    }
  }

  /**
   * Clear all stored data
   */
  public async clearStoredData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.RESTAURANT_DATA);
      await AsyncStorage.removeItem(STORAGE_KEYS.LAST_FETCH_TIME);
      await SecureStore.deleteItemAsync(STORAGE_KEYS.RESTAURANT_DATA_BACKUP);
      this.restaurantData = null;

      // Clear Zustand store
      useRestaurantStore.getState().clearRestaurantData();

      console.log('[RestaurantDataManager] Cleared all stored data');
    } catch (error) {
      console.error('[RestaurantDataManager] Failed to clear stored data:', error);
    }
  }


  /**
   * Parse operating hours from database location data
   */
  private parseOperatingHours(location: any): OperatingHours {
    return {
      monday: {
        open: location.monday_open || "09:00",
        close: location.monday_close || "22:00",
        isClosed: !location.monday_open
      },
      tuesday: {
        open: location.tuesday_open || "09:00",
        close: location.tuesday_close || "22:00",
        isClosed: !location.tuesday_open
      },
      wednesday: {
        open: location.wednesday_open || "09:00",
        close: location.wednesday_close || "22:00",
        isClosed: !location.wednesday_open
      },
      thursday: {
        open: location.thursday_open || "09:00",
        close: location.thursday_close || "22:00",
        isClosed: !location.thursday_open
      },
      friday: {
        open: location.friday_open || "09:00",
        close: location.friday_close || "22:00",
        isClosed: !location.friday_open
      },
      saturday: {
        open: location.saturday_open || "09:00",
        close: location.saturday_close || "22:00",
        isClosed: !location.saturday_open
      },
      sunday: {
        open: location.sunday_open || "09:00",
        close: location.sunday_close || "22:00",
        isClosed: !location.sunday_open
      },
    };
  }

  /**
   * Get default operating hours (fallback)
   */
  private getDefaultOperatingHours() {
    const defaultHours = {
      open: '09:00',
      close: '22:00',
      isClosed: false,
    };

    return {
      monday: defaultHours,
      tuesday: defaultHours,
      wednesday: defaultHours,
      thursday: defaultHours,
      friday: defaultHours,
      saturday: defaultHours,
      sunday: defaultHours,
    };
  }

  /**
   * Get fallback restaurant data when API is unavailable
   */
  private getFallbackRestaurantData(): RestaurantData {
    return {
      franchiseId: '1',
      locationId: '1',
      kioskId: config.DEVICE_ID, // Use configured device ID instead of generating random one
      restaurantName: 'Zorgo Restaurant',
      timezone: 'America/New_York',
      operatingHours: this.getDefaultOperatingHours(),
      lastUpdated: new Date(),
    };
  }

  /**
   * Check if manager is properly initialized
   */
  public isReady(): boolean {
    return this.isInitialized && this.restaurantData !== null;
  }
}