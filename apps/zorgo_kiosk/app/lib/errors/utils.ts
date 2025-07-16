import { AppError, ErrorCategory, ERROR_CATEGORIES } from './types';

// Type alias for compatibility with ErrorModal
export type CategorizedError = AppError;

// Error icon mapping
export function getErrorIcon(category: ErrorCategory): string {
  switch (category) {
    case ERROR_CATEGORIES.STRIPE_SDK_NOT_INITIALIZED:
    case ERROR_CATEGORIES.STRIPE_CONNECTION:
      return '💳';
    case ERROR_CATEGORIES.STRIPE_PAYMENT:
    case ERROR_CATEGORIES.PAYMENT_PROCESSING:
      return '💸';
    case ERROR_CATEGORIES.READER_CONNECTION:
    case ERROR_CATEGORIES.READER_DISCOVERY:
      return '📱';
    case ERROR_CATEGORIES.NETWORK_ERROR:
      return '📡';
    case ERROR_CATEGORIES.VALIDATION_ERROR:
      return '⚠️';
    case ERROR_CATEGORIES.API_ERROR:
      return '🔧';
    case ERROR_CATEGORIES.AUTHENTICATION_ERROR:
      return '🔐';
    case ERROR_CATEGORIES.PERMISSION_ERROR:
      return '🚫';
    case ERROR_CATEGORIES.UNKNOWN_ERROR:
    default:
      return '❌';
  }
}

// Error color mapping
export function getErrorColor(category: ErrorCategory): string {
  switch (category) {
    case ERROR_CATEGORIES.STRIPE_SDK_NOT_INITIALIZED:
    case ERROR_CATEGORIES.READER_DISCOVERY:
      return '#F59E0B'; // amber-500 - low severity
    case ERROR_CATEGORIES.STRIPE_CONNECTION:
    case ERROR_CATEGORIES.READER_CONNECTION:
    case ERROR_CATEGORIES.NETWORK_ERROR:
      return '#EF4444'; // red-500 - medium severity
    case ERROR_CATEGORIES.PAYMENT_PROCESSING:
    case ERROR_CATEGORIES.STRIPE_PAYMENT:
    case ERROR_CATEGORIES.API_ERROR:
      return '#DC2626'; // red-600 - high severity
    case ERROR_CATEGORIES.AUTHENTICATION_ERROR:
    case ERROR_CATEGORIES.PERMISSION_ERROR:
    case ERROR_CATEGORIES.UNKNOWN_ERROR:
      return '#991B1B'; // red-800 - critical severity
    case ERROR_CATEGORIES.VALIDATION_ERROR:
      return '#D97706'; // amber-600 - validation errors
    default:
      return '#6B7280'; // gray-500 - default
  }
}

// Helper to get error display info
export function getErrorDisplayInfo(error: AppError) {
  return {
    icon: getErrorIcon(error.type),
    color: getErrorColor(error.type),
    category: error.type,
    userMessage: error.userMessage,
    suggestedAction: error.recoveryActions.length > 0 ? getRecoveryActionText(error.recoveryActions[0]) : undefined,
    canRetry: error.recoverable && error.retryCount < error.maxRetries,
    code: error.id,
    message: error.message,
  };
}

// Convert recovery action to user-friendly text
function getRecoveryActionText(action: string): string {
  switch (action) {
    case 'retry':
      return 'Try the operation again';
    case 'restart_flow':
      return 'Start over from the beginning';
    case 'reconnect_reader':
      return 'Reconnect the card reader';
    case 'reinitialize_sdk':
      return 'Restart the payment system';
    case 'contact_support':
      return 'Contact support for assistance';
    case 'refresh_app':
      return 'Refresh the application';
    default:
      return 'Check your setup and try again';
  }
}