/**
 * Application constants and configuration
 */

// API Configuration
export const API_CONFIG = {
  BASE_URL: 'https://api.zorgotech.com',
  TIMEOUT: 30000, // 30 seconds
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000, // 1 second base delay
} as const;

// Stripe Terminal Configuration
export const STRIPE_CONFIG = {
  DISCOVERY_TIMEOUT: 10000, // 10 seconds
  CONNECTION_TIMEOUT: 15000, // 15 seconds
  MAX_RETRY_ATTEMPTS: 3,
  READER_DISCOVERY_METHOD: 'bluetoothScan',
  SIMULATED_MODE: true,
} as const;

// UI Configuration
export const UI_CONFIG = {
  ANIMATION_DURATION: 300,
  SEARCH_DEBOUNCE: 500,
  AUTO_LOGOUT_TIME: 300000, // 5 minutes
  NOTIFICATION_DURATION: 3000,
  MAX_CART_ITEMS: 50,
  MAX_ITEM_QUANTITY: 99,
} as const;

// Validation Rules
export const VALIDATION_RULES = {
  PHONE_NUMBER_LENGTH: 10,
  MIN_PASSWORD_LENGTH: 8,
  MAX_ITEM_NAME_LENGTH: 100,
  MAX_COMMENT_LENGTH: 500,
  MIN_CART_VALUE: 0.01,
  MAX_CART_VALUE: 1000.00,
  TAX_RATE: 0.06, // 6%
} as const;

// Error Retry Configuration
export const RETRY_CONFIG = {
  NETWORK_ERROR: 3,
  STRIPE_CONNECTION: 3,
  READER_CONNECTION: 2,
  PAYMENT_PROCESSING: 1,
  API_TIMEOUT: 2,
} as const;

// Feature Flags
export const FEATURE_FLAGS = {
  VOICE_ASSISTANT: true,
  ML_RECOMMENDATIONS: true,
  PAYMENT_SIMULATION: true,
  ERROR_REPORTING: true,
  DEBUG_MODE: __DEV__,
} as const;

// Component Keys for Testing
export const TEST_IDS = {
  // Navigation
  BACK_BUTTON: 'back-button',
  MENU_BUTTON: 'menu-button',
  
  // Cart
  CART_BUTTON: 'cart-button',
  CHECKOUT_BUTTON: 'checkout-button',
  ADD_TO_CART: 'add-to-cart',
  REMOVE_FROM_CART: 'remove-from-cart',
  
  // Payment
  PAYMENT_BUTTON: 'payment-button',
  SIMULATE_SUCCESS: 'simulate-success',
  SIMULATE_FAILURE: 'simulate-failure',
  
  // Modals
  ITEM_MODAL: 'item-customization-modal',
  ERROR_MODAL: 'error-modal',
  PHONE_MODAL: 'phone-number-modal',
  
  // Forms
  PHONE_INPUT: 'phone-input',
  SEARCH_INPUT: 'search-input',
  QUANTITY_INPUT: 'quantity-input',
} as const;

// Status Messages
export const STATUS_MESSAGES = {
  LOADING: 'Loading...',
  CONNECTING: 'Connecting...',
  PROCESSING: 'Processing...',
  SUCCESS: 'Success!',
  ERROR: 'Error occurred',
  RETRY: 'Retrying...',
  OFFLINE: 'Offline',
} as const;

// Local Storage Keys
export const STORAGE_KEYS = {
  USER_PREFERENCES: 'user_preferences',
  CART_BACKUP: 'cart_backup',
  LAST_LOCATION: 'last_location',
  READER_PREFERENCES: 'reader_preferences',
  ERROR_LOGS: 'error_logs',
} as const;

// Menu Categories
export const SPECIAL_CATEGORIES = {
  RECOMMENDATIONS: -1,
  ALL_ITEMS: 0,
  FEATURED: -2,
} as const;

// Payment Types
export const PAYMENT_TYPES = {
  CARD_PRESENT: 'CARD_PRESENT',
  POS_SIMULATED: 'POS_SIMULATED',
  CASH: 'CASH',
} as const;

// Order Status
export const ORDER_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  PREPARING: 'preparing',
  READY: 'ready',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
} as const;