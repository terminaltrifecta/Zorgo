// Persistent storage keys for kiosk setup data
export const PERSISTENT_KEYS = {
  RESTAURANT_SETUP: 'kiosk_restaurant_setup',
  USER_SESSION: 'kiosk_user_session',
  LOCATION_CONFIG: 'kiosk_location_config',
  KIOSK_ID: 'kiosk_unique_id'
} as const;

// Types for persistent data
export interface RestaurantSetupData {
  franchiseId: string;
  locationId: string;
  restaurantName: string;
  isSetupComplete: boolean;
  setupTimestamp: string;
  ownerUserId: string;
}

export interface LocationConfigData {
  operatingHours: any; // OperatingHours type
  timezone: string;
  forceClose: boolean;
  kioskId: string;
}

export interface UserSessionData {
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  lastLogin: string;
}