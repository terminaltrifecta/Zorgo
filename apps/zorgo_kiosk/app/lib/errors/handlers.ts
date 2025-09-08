import { ZodError } from 'zod';
import * as Sentry from '@sentry/react-native';
import { 
  AppError, 
  ERROR_CATEGORIES, 
  ERROR_MESSAGES, 
  RECOVERY_ACTIONS,
  ErrorCategory,
  isRetryableError,
  getErrorSeverity 
} from './types';

let errorIdCounter = 0;

// Generate unique error ID
function generateErrorId(): string {
  return `error_${Date.now()}_${++errorIdCounter}`;
}

// Create standardized AppError from any error
export function createAppError(
  error: unknown,
  context?: Record<string, any>,
  overrides?: Partial<AppError>
): AppError {
  const errorId = generateErrorId();
  const timestamp = Date.now();

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const firstError = error.issues[0];
    return {
      id: errorId,
      type: ERROR_CATEGORIES.VALIDATION_ERROR,
      message: firstError.message,
      userMessage: `Please check: ${firstError.path.join('.')} - ${firstError.message}`,
      severity: getErrorSeverity(ERROR_CATEGORIES.VALIDATION_ERROR),
      recoverable: false,
      retryCount: 0,
      maxRetries: 0,
      timestamp,
      context: { ...context, zodErrors: error.issues },
      recoveryActions: [RECOVERY_ACTIONS.NONE],
      ...overrides,
    };
  }

  // Handle known error types from error message patterns
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorType = categorizeError(errorMessage);
  const errorInfo = ERROR_MESSAGES[errorType];

  const appError: AppError = {
    id: errorId,
    type: errorType,
    message: errorMessage,
    userMessage: errorInfo.message,
    severity: getErrorSeverity(errorType),
    recoverable: isRetryableError(errorType),
    retryCount: 0,
    maxRetries: errorType === ERROR_CATEGORIES.STRIPE_CONNECTION ? 3 : 2,
    timestamp,
    context,
    stack: error instanceof Error ? error.stack : undefined,
    recoveryActions: errorInfo.actions,
    ...overrides,
  };

  // Report to Sentry for critical errors
  if (appError.severity === 'critical' || appError.severity === 'high') {
    Sentry.captureException(error, {
      tags: {
        errorType: appError.type,
        severity: appError.severity,
      },
      extra: {
        context: appError.context,
        userMessage: appError.userMessage,
      },
    });
  }

  return appError;
}

// Categorize errors based on message content
function categorizeError(errorMessage: string): ErrorCategory {
  const message = errorMessage.toLowerCase();

  // Stripe SDK errors
  if (message.includes('sdk') && (message.includes('not initialized') || message.includes('initialize'))) {
    return ERROR_CATEGORIES.STRIPE_SDK_NOT_INITIALIZED;
  }

  // Stripe connection errors
  if (message.includes('stripe') || message.includes('connection token')) {
    return ERROR_CATEGORIES.STRIPE_CONNECTION;
  }

  // Reader-specific errors
  if (message.includes('reader') && message.includes('connect')) {
    return ERROR_CATEGORIES.READER_CONNECTION;
  }

  if (message.includes('reader') && (message.includes('discover') || message.includes('find'))) {
    return ERROR_CATEGORIES.READER_DISCOVERY;
  }

  // Payment processing errors
  if (message.includes('payment') && (message.includes('process') || message.includes('failed'))) {
    return ERROR_CATEGORIES.PAYMENT_PROCESSING;
  }

  // Network errors
  if (message.includes('network') || message.includes('internet') || 
      message.includes('connection') || message.includes('timeout') ||
      message.includes('fetch')) {
    return ERROR_CATEGORIES.NETWORK_ERROR;
  }

  // API errors
  if (message.includes('api') || message.includes('service') || 
      message.includes('server') || message.includes('http')) {
    return ERROR_CATEGORIES.API_ERROR;
  }

  // Authentication errors
  if (message.includes('auth') || message.includes('unauthorized') || 
      message.includes('forbidden')) {
    return ERROR_CATEGORIES.AUTHENTICATION_ERROR;
  }

  // Permission errors
  if (message.includes('permission') || message.includes('access denied')) {
    return ERROR_CATEGORIES.PERMISSION_ERROR;
  }

  return ERROR_CATEGORIES.UNKNOWN_ERROR;
}

// Enhanced error handling for RTK Query errors
export function handleRTKQueryError(error: any, context?: Record<string, any>): AppError {
  if (error?.status) {
    // HTTP status code errors
    switch (error.status) {
      case 401:
        return createAppError(new Error('Authentication required'), context, {
          type: ERROR_CATEGORIES.AUTHENTICATION_ERROR,
        });
      case 403:
        return createAppError(new Error('Access forbidden'), context, {
          type: ERROR_CATEGORIES.PERMISSION_ERROR,
        });
      case 404:
        return createAppError(new Error('Service not found'), context, {
          type: ERROR_CATEGORIES.API_ERROR,
        });
      case 500:
      case 502:
      case 503:
        return createAppError(new Error('Server error'), context, {
          type: ERROR_CATEGORIES.API_ERROR,
        });
      default:
        return createAppError(new Error(`API error: ${error.status}`), context, {
          type: ERROR_CATEGORIES.API_ERROR,
        });
    }
  }

  if (error?.data?.message) {
    return createAppError(new Error(error.data.message), context);
  }

  return createAppError(error, context);
}

// Calculate exponential backoff delay
export function calculateBackoffDelay(retryCount: number, baseDelay: number = 1000): number {
  const delay = baseDelay * Math.pow(2, retryCount);
  const jitter = Math.random() * 0.1 * delay; // Add 10% jitter
  return Math.min(delay + jitter, 30000); // Cap at 30 seconds
}

// Helper to check if error should trigger automatic retry
export function shouldAutoRetry(error: AppError): boolean {
  return error.recoverable && 
         error.retryCount < error.maxRetries &&
         error.type !== ERROR_CATEGORIES.VALIDATION_ERROR;
}

// Helper to get user-friendly error message
export function getUserErrorMessage(error: AppError): { title: string; message: string } {
  const errorInfo = ERROR_MESSAGES[error.type];
  return {
    title: errorInfo.title,
    message: error.context?.userOverride || errorInfo.message,
  };
}