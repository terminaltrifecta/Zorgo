/**
 * Shared Components
 * 
 * React components used across Zorgo apps
 */

// =================================================================
// Receipt Components
// =================================================================

// Main Receipt Component
export { default as Receipt } from './Receipt';

// Receipt Sub-components
export { default as CustomerInfo } from './receiptComponents/customerInfo';
export { default as DateTime } from './receiptComponents/dateTime';
export { default as ItemList } from './receiptComponents/itemList';
export { default as OrderNumber } from './receiptComponents/orderNumber';

// Receipt component registry (for dynamic rendering)
export * from './receiptComponents/registry';

// Receipt colors/theming
export * from './receiptComponents/colors';

// =================================================================
// Terminal Components
// =================================================================

export { default as TerminalInitializer } from './TerminalInitializer';

