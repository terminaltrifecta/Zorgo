// Error types and constants
export * from './types';
export * from './handlers';
export * from './utils';

// Commonly used exports for convenience
export { createAppError, handleRTKQueryError } from './handlers';
export { CategorizedError, getErrorIcon, getErrorColor, getErrorDisplayInfo } from './utils';
export { AppError, ErrorCategory, ERROR_CATEGORIES, ERROR_MESSAGES } from './types';