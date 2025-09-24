import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { useAuthStore } from '../store/authStore';
import type {
  LoginCredentials,
  AuthData,
  AuthResult,
  KioskError
} from '../types/kiosk';
import { config } from '../config/environment';

// Storage keys
const STORAGE_KEYS = {
  AUTH_DATA: 'kiosk_auth_data',
  SETUP_STATUS: 'kiosk_setup_complete',
  LAST_LOGIN: 'kiosk_last_login',
  REFRESH_TOKEN: 'kiosk_refresh_token',
};

// Token refresh threshold (5 minutes before expiration)
const TOKEN_REFRESH_THRESHOLD = 5 * 60 * 1000;

export class AuthenticationManager {
  private static instance: AuthenticationManager;
  private authData: AuthData | null = null;
  private isInitialized: boolean = false;
  private refreshTimeout: NodeJS.Timeout | null = null;

  private constructor() {}

  public static getInstance(): AuthenticationManager {
    if (!AuthenticationManager.instance) {
      AuthenticationManager.instance = new AuthenticationManager();
    }
    return AuthenticationManager.instance;
  }

  /**
   * Initialize the authentication manager
   */
  public async initialize(): Promise<void> {
    try {
      console.log('[AuthenticationManager] Initializing...');

      // Load existing auth state
      const existingAuth = await this.loadAuthState();
      if (existingAuth) {
        this.authData = existingAuth;

        // Update Zustand store
        useAuthStore.getState().setAuthData(existingAuth);

        console.log('[AuthenticationManager] Loaded existing auth state');

        // Check if token needs refresh
        if (await this.shouldRefreshToken()) {
          console.log('[AuthenticationManager] Token needs refresh');
          await this.refreshAuthToken();
        }

        // Setup automatic token refresh
        this.scheduleTokenRefresh();
      } else {
        console.log('[AuthenticationManager] No existing auth state found');
      }

      this.isInitialized = true;
      console.log('[AuthenticationManager] Initialization complete');
    } catch (error) {
      console.error('[AuthenticationManager] Initialization failed:', error);
      throw new Error(`Failed to initialize AuthenticationManager: ${error}`);
    }
  }

  /**
   * Perform initial login with Google OAuth for owner/manager
   */
  public async performInitialLogin(): Promise<AuthResult> {
    try {
      console.log('[AuthenticationManager] Starting Google OAuth login...');

      // Sign in with Google OAuth via Supabase
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'exp://localhost:8081//auth'
        }
      });

      if (error) {
        throw new Error(`OAuth failed: ${error.message}`);
      }

      // Wait for auth session to be established
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.user) {
        throw new Error('No authenticated user found after OAuth');
      }

      console.log('[AuthenticationManager] OAuth successful, verifying employee permissions...');

      // Verify user is an employee with owner role
      const { data: employee, error: employeeError } = await supabase
        .from('employees')
        .select(`
          employee_id,
          employee_role_assignments(
            employee_roles(role_name, franchise_id)
          )
        `)
        .eq('user_id', session.user.id)
        .single();

      if (employeeError || !employee) {
        throw new Error('User is not registered as an employee');
      }

      // Check if employee has owner role
      const hasOwnerRole = employee.employee_role_assignments.some(
        (assignment: any) => assignment.employee_roles.role_name === 'owner'
      );

      if (!hasOwnerRole) {
        throw new Error('Access denied: Owner permissions required for kiosk setup');
      }

      // Transform to our AuthData interface
      const authData: AuthData = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token || '',
        expiresAt: new Date(session.expires_at! * 1000),
        setupComplete: false, // Will be set separately
        lastLogin: new Date(),
      };

      // Save auth state
      await this.saveAuthState(authData);

      // Schedule token refresh
      this.scheduleTokenRefresh();

      console.log('[AuthenticationManager] Login and role verification successful');
      return {
        success: true,
        data: authData,
      };
    } catch (error) {
      console.error('[AuthenticationManager] Login failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown authentication error',
      };
    }
  }

  /**
   * Save authentication state to secure storage
   */
  public async saveAuthState(authData: AuthData): Promise<void> {
    try {
      console.log('[AuthenticationManager] Saving auth state...');

      // Save non-sensitive data to AsyncStorage
      const publicAuthData = {
        expiresAt: authData.expiresAt.toISOString(),
        setupComplete: authData.setupComplete,
        lastLogin: authData.lastLogin.toISOString(),
      };

      await AsyncStorage.setItem(STORAGE_KEYS.AUTH_DATA, JSON.stringify(publicAuthData));

      // Save sensitive tokens to SecureStore
      await SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, JSON.stringify({
        accessToken: authData.accessToken,
        refreshToken: authData.refreshToken,
      }));

      this.authData = authData;

      // Update Zustand store
      useAuthStore.getState().setAuthData(authData);

      console.log('[AuthenticationManager] Auth state saved successfully');
    } catch (error) {
      console.error('[AuthenticationManager] Failed to save auth state:', error);
      throw new Error(`Failed to save auth state: ${error}`);
    }
  }

  /**
   * Save persistent setup data after successful authentication and location fetch
   */
  public async savePersistentSetupData(
    restaurantData: any,
    userId: string,
    authData: AuthData
  ): Promise<void> {
    try {
      console.log('[AuthenticationManager] Saving persistent setup data...');

      const { PERSISTENT_KEYS } = await import('../config/storage');

      // Save restaurant setup data
      const restaurantSetup = {
        franchiseId: restaurantData.franchiseId,
        locationId: restaurantData.locationId,
        restaurantName: restaurantData.restaurantName,
        isSetupComplete: true,
        setupTimestamp: new Date().toISOString(),
        ownerUserId: userId,
      };

      // Save location configuration
      const locationConfig = {
        operatingHours: restaurantData.operatingHours,
        timezone: restaurantData.timezone,
        forceClose: false, // Default to false on setup
        kioskId: restaurantData.kioskId,
      };

      // Save user session
      const userSession = {
        userId: userId,
        accessToken: authData.accessToken,
        refreshToken: authData.refreshToken,
        expiresAt: authData.expiresAt.toISOString(),
        lastLogin: authData.lastLogin.toISOString(),
      };

      await AsyncStorage.multiSet([
        [PERSISTENT_KEYS.RESTAURANT_SETUP, JSON.stringify(restaurantSetup)],
        [PERSISTENT_KEYS.LOCATION_CONFIG, JSON.stringify(locationConfig)],
        [PERSISTENT_KEYS.USER_SESSION, JSON.stringify(userSession)],
      ]);

      console.log('[AuthenticationManager] Persistent setup data saved successfully');
    } catch (error) {
      console.error('[AuthenticationManager] Failed to save persistent setup data:', error);
      throw new Error(`Failed to save persistent setup data: ${error}`);
    }
  }

  /**
   * Load authentication state from storage
   */
  public async loadAuthState(): Promise<AuthData | null> {
    try {
      console.log('[AuthenticationManager] Loading auth state...');

      // Load public data
      const publicDataString = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_DATA);
      if (!publicDataString) {
        console.log('[AuthenticationManager] No auth data found');
        return null;
      }

      const publicData = JSON.parse(publicDataString);

      // Load sensitive tokens
      const tokenDataString = await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
      if (!tokenDataString) {
        console.log('[AuthenticationManager] No token data found');
        return null;
      }

      const tokenData = JSON.parse(tokenDataString);

      // Combine and validate
      const authData: AuthData = {
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt: new Date(publicData.expiresAt),
        setupComplete: publicData.setupComplete,
        lastLogin: new Date(publicData.lastLogin),
      };

      // Validate auth data
      if (this.validateAuthData(authData)) {
        console.log('[AuthenticationManager] Loaded valid auth state');
        return authData;
      } else {
        console.warn('[AuthenticationManager] Auth data validation failed, clearing state');
        await this.clearAuthState();
        return null;
      }
    } catch (error) {
      console.error('[AuthenticationManager] Failed to load auth state:', error);
      return null;
    }
  }

  /**
   * Refresh authentication token
   */
  public async refreshAuthToken(): Promise<boolean> {
    try {
      if (!this.authData?.refreshToken) {
        console.warn('[AuthenticationManager] No refresh token available');
        return false;
      }

      console.log('[AuthenticationManager] Refreshing auth token...');

      const refreshUrl = `${config.SUPABASE_URL}/auth/refresh`;

      const response = await fetch(refreshUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authData.refreshToken}`,
        },
        body: JSON.stringify({
          refresh_token: this.authData.refreshToken,
        }),
      });

      if (!response.ok) {
        console.error('[AuthenticationManager] Token refresh failed:', response.status);
        return false;
      }

      const data = await response.json();

      // Update auth data with new tokens
      const updatedAuthData: AuthData = {
        ...this.authData,
        accessToken: data.access_token || data.token,
        refreshToken: data.refresh_token || this.authData.refreshToken,
        expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000),
        lastLogin: new Date(),
      };

      await this.saveAuthState(updatedAuthData);

      // Schedule next refresh
      this.scheduleTokenRefresh();

      console.log('[AuthenticationManager] Token refreshed successfully');
      return true;
    } catch (error) {
      console.error('[AuthenticationManager] Token refresh error:', error);
      return false;
    }
  }

  /**
   * Check if the kiosk setup is complete
   */
  public async isSetupComplete(): Promise<boolean> {
    try {
      if (this.authData) {
        return this.authData.setupComplete;
      }

      // Check storage directly if not in memory
      const authData = await this.loadAuthState();
      return authData?.setupComplete || false;
    } catch (error) {
      console.error('[AuthenticationManager] Error checking setup status:', error);
      return false;
    }
  }

  /**
   * Mark setup as complete
   */
  public async markSetupComplete(): Promise<void> {
    try {
      console.log('[AuthenticationManager] Marking setup as complete...');

      if (!this.authData) {
        throw new Error('No auth data available');
      }

      const updatedAuthData: AuthData = {
        ...this.authData,
        setupComplete: true,
      };

      await this.saveAuthState(updatedAuthData);
      console.log('[AuthenticationManager] Setup marked as complete');
    } catch (error) {
      console.error('[AuthenticationManager] Failed to mark setup complete:', error);
      throw error;
    }
  }

  /**
   * Check if user is authenticated
   */
  public isAuthenticated(): boolean {
    if (!this.authData) return false;

    // Check if token is still valid
    const now = new Date();
    const expiresAt = new Date(this.authData.expiresAt);

    return now < expiresAt;
  }

  /**
   * Get current access token
   */
  public getAccessToken(): string | null {
    if (!this.isAuthenticated()) return null;
    return this.authData?.accessToken || null;
  }

  /**
   * Get current auth data
   */
  public getAuthData(): AuthData | null {
    return this.authData;
  }

  /**
   * Clear all authentication state
   */
  public async clearAuthState(): Promise<void> {
    try {
      console.log('[AuthenticationManager] Clearing auth state...');

      await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_DATA);
      await AsyncStorage.removeItem(STORAGE_KEYS.SETUP_STATUS);
      await AsyncStorage.removeItem(STORAGE_KEYS.LAST_LOGIN);
      await SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN);

      this.authData = null;

      // Clear Zustand store
      useAuthStore.getState().clearAuth();

      // Clear any scheduled refresh
      if (this.refreshTimeout) {
        clearTimeout(this.refreshTimeout);
        this.refreshTimeout = null;
      }

      console.log('[AuthenticationManager] Auth state cleared');
    } catch (error) {
      console.error('[AuthenticationManager] Failed to clear auth state:', error);
    }
  }

  /**
   * Check if token should be refreshed
   */
  private async shouldRefreshToken(): Promise<boolean> {
    if (!this.authData) return false;

    const now = new Date();
    const expiresAt = new Date(this.authData.expiresAt);
    const timeUntilExpiry = expiresAt.getTime() - now.getTime();

    return timeUntilExpiry <= TOKEN_REFRESH_THRESHOLD;
  }

  /**
   * Schedule automatic token refresh
   */
  private scheduleTokenRefresh(): void {
    if (!this.authData) return;

    // Clear existing timeout
    if (this.refreshTimeout) {
      clearTimeout(this.refreshTimeout);
    }

    const now = new Date();
    const expiresAt = new Date(this.authData.expiresAt);
    const timeUntilRefresh = expiresAt.getTime() - now.getTime() - TOKEN_REFRESH_THRESHOLD;

    if (timeUntilRefresh > 0) {
      console.log(`[AuthenticationManager] Scheduling token refresh in ${Math.round(timeUntilRefresh / 1000 / 60)} minutes`);

      this.refreshTimeout = setTimeout(async () => {
        console.log('[AuthenticationManager] Automatic token refresh triggered');
        await this.refreshAuthToken();
      }, timeUntilRefresh);
    } else {
      // Token needs immediate refresh
      console.log('[AuthenticationManager] Token needs immediate refresh');
      this.refreshAuthToken();
    }
  }

  /**
   * Validate auth data structure
   */
  private validateAuthData(authData: any): boolean {
    try {
      if (!authData || typeof authData !== 'object') return false;

      const requiredFields = ['accessToken', 'refreshToken', 'expiresAt', 'setupComplete', 'lastLogin'];
      for (const field of requiredFields) {
        if (authData[field] === undefined) {
          console.warn(`[AuthenticationManager] Missing field: ${field}`);
          return false;
        }
      }

      // Validate token types
      if (typeof authData.accessToken !== 'string' || typeof authData.refreshToken !== 'string') {
        console.warn('[AuthenticationManager] Invalid token types');
        return false;
      }

      // Validate dates
      const expiresAt = new Date(authData.expiresAt);
      const lastLogin = new Date(authData.lastLogin);
      if (isNaN(expiresAt.getTime()) || isNaN(lastLogin.getTime())) {
        console.warn('[AuthenticationManager] Invalid date fields');
        return false;
      }

      return true;
    } catch (error) {
      console.error('[AuthenticationManager] Auth data validation error:', error);
      return false;
    }
  }

  /**
   * Check if manager is ready
   */
  public isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Cleanup resources
   */
  public destroy(): void {
    if (this.refreshTimeout) {
      clearTimeout(this.refreshTimeout);
      this.refreshTimeout = null;
    }
    console.log('[AuthenticationManager] Resources cleaned up');
  }
}