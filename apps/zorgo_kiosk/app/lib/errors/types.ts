import { z } from 'zod';

// Error categories for consistent handling
export const ERROR_CATEGORIES = {
  STRIPE_SDK_NOT_INITIALIZED: 'stripe_sdk_not_initialized',
  STRIPE_CONNECTION: 'stripe_connection',
  STRIPE_PAYMENT: 'stripe_payment',
  READER_CONNECTION: 'reader_connection',
  READER_DISCOVERY: 'reader_discovery',
  PAYMENT_PROCESSING: 'payment_processing',
  NETWORK_ERROR: 'network_error',
  VALIDATION_ERROR: 'validation_error',
  API_ERROR: 'api_error',
  AUTHENTICATION_ERROR: 'authentication_error',
  PERMISSION_ERROR: 'permission_error',
  UNKNOWN_ERROR: 'unknown_error',
} as const;

export type ErrorCategory = typeof ERROR_CATEGORIES[keyof typeof ERROR_CATEGORIES];

// Error severity levels
export const ERROR_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;

export type ErrorSeverity = typeof ERROR_SEVERITY[keyof typeof ERROR_SEVERITY];

// Recovery action types
export const RECOVERY_ACTIONS = {
  RETRY: 'retry',
  RESTART_FLOW: 'restart_flow',
  RECONNECT_READER: 'reconnect_reader',
  REINITIALIZE_SDK: 'reinitialize_sdk',
  REQUEST_PERMISSIONS: 'request_permissions',
  CONTACT_SUPPORT: 'contact_support',
  REFRESH_APP: 'refresh_app',
  NONE: 'none',
} as const;

export type RecoveryAction = typeof RECOVERY_ACTIONS[keyof typeof RECOVERY_ACTIONS];

// Main error interface
export interface AppError {
  id: string;
  type: ErrorCategory;
  message: string;
  userMessage: string;
  severity: ErrorSeverity;
  recoverable: boolean;
  retryCount: number;
  maxRetries: number;
  timestamp: number;
  context?: Record<string, any>;
  stack?: string;
  recoveryActions: RecoveryAction[];
}

// Error state interface for Redux
export interface ErrorState {
  currentError: AppError | null;
  errorHistory: AppError[];
  isRecovering: boolean;
  debugMode: boolean;
}

// Stripe-specific error codes
export const STRIPE_ERROR_CODES = {
  SDK_NOT_INITIALIZED: 'stripe_sdk_not_initialized',
  READER_NOT_CONNECTED: 'reader_not_connected',
  PAYMENT_INTENT_INVALID: 'payment_intent_invalid',
  PAYMENT_CANCELED: 'payment_canceled',
  PAYMENT_DECLINED: 'payment_declined',
  NETWORK_CONNECTION_FAILED: 'network_connection_failed',
  READER_DISCOVERY_TIMEOUT: 'reader_discovery_timeout',
  CONNECTION_TOKEN_INVALID: 'connection_token_invalid',
} as const;

// User-friendly error messages
export const ERROR_MESSAGES: Record<ErrorCategory, { title: string; message: string; actions: RecoveryAction[] }> = {
  [ERROR_CATEGORIES.STRIPE_SDK_NOT_INITIALIZED]: {
    title: "Payment System Starting",
    message: "Setting up the payment system. This will just take a moment.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.REINITIALIZE_SDK],
  },
  [ERROR_CATEGORIES.STRIPE_CONNECTION]: {
    title: "Connection Issue",
    message: "Having trouble connecting to the payment system. Let's try again.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.RESTART_FLOW],
  },
  [ERROR_CATEGORIES.READER_CONNECTION]: {
    title: "Reader Connection",
    message: "Connecting to the card reader. Please wait a moment.",
    actions: [RECOVERY_ACTIONS.RECONNECT_READER, RECOVERY_ACTIONS.RESTART_FLOW],
  },
  [ERROR_CATEGORIES.READER_DISCOVERY]: {
    title: "Finding Card Reader",
    message: "Looking for the card reader. This might take a few seconds.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.RECONNECT_READER],
  },
  [ERROR_CATEGORIES.PAYMENT_PROCESSING]: {
    title: "Payment Processing",
    message: "There was an issue processing your payment. Let's try again.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.RESTART_FLOW],
  },
  [ERROR_CATEGORIES.NETWORK_ERROR]: {
    title: "Connection Problem",
    message: "Check your internet connection and try again.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.REFRESH_APP],
  },
  [ERROR_CATEGORIES.VALIDATION_ERROR]: {
    title: "Invalid Information",
    message: "Please check your information and try again.",
    actions: [RECOVERY_ACTIONS.NONE],
  },
  [ERROR_CATEGORIES.API_ERROR]: {
    title: "Service Unavailable",
    message: "Our service is temporarily unavailable. Please try again in a moment.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.CONTACT_SUPPORT],
  },
  [ERROR_CATEGORIES.AUTHENTICATION_ERROR]: {
    title: "Authentication Required",
    message: "Please sign in again to continue.",
    actions: [RECOVERY_ACTIONS.RESTART_FLOW],
  },
  [ERROR_CATEGORIES.PERMISSION_ERROR]: {
    title: "Permission Required",
    message: "Location access is needed to discover Bluetooth payment readers.",
    actions: [RECOVERY_ACTIONS.REQUEST_PERMISSIONS, RECOVERY_ACTIONS.RETRY],
  },
  [ERROR_CATEGORIES.UNKNOWN_ERROR]: {
    title: "Something Went Wrong",
    message: "An unexpected error occurred. Let's try again.",
    actions: [RECOVERY_ACTIONS.RETRY, RECOVERY_ACTIONS.REFRESH_APP, RECOVERY_ACTIONS.CONTACT_SUPPORT],
  },
};

// Helper function to determine if an error is retryable
export function isRetryableError(errorType: ErrorCategory): boolean {
  const retryableErrors = [
    ERROR_CATEGORIES.STRIPE_CONNECTION,
    ERROR_CATEGORIES.READER_CONNECTION,
    ERROR_CATEGORIES.READER_DISCOVERY,
    ERROR_CATEGORIES.PAYMENT_PROCESSING,
    ERROR_CATEGORIES.NETWORK_ERROR,
    ERROR_CATEGORIES.API_ERROR,
  ];
  return retryableErrors.includes(errorType);
}

// Helper function to get error severity
export function getErrorSeverity(errorType: ErrorCategory): ErrorSeverity {
  switch (errorType) {
    case ERROR_CATEGORIES.STRIPE_SDK_NOT_INITIALIZED:
    case ERROR_CATEGORIES.READER_DISCOVERY:
      return ERROR_SEVERITY.LOW;
    case ERROR_CATEGORIES.STRIPE_CONNECTION:
    case ERROR_CATEGORIES.READER_CONNECTION:
    case ERROR_CATEGORIES.NETWORK_ERROR:
      return ERROR_SEVERITY.MEDIUM;
    case ERROR_CATEGORIES.PAYMENT_PROCESSING:
    case ERROR_CATEGORIES.API_ERROR:
      return ERROR_SEVERITY.HIGH;
    case ERROR_CATEGORIES.AUTHENTICATION_ERROR:
    case ERROR_CATEGORIES.PERMISSION_ERROR:
    case ERROR_CATEGORIES.UNKNOWN_ERROR:
      return ERROR_SEVERITY.CRITICAL;
    default:
      return ERROR_SEVERITY.MEDIUM;
  }
}