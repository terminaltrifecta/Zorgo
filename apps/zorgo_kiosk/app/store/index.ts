// Export consolidated Zustand stores
export { useOrderStore } from './useOrderStore';
export { usePaymentStore } from './usePaymentStore';
export { useAppStore } from './useAppStore';

// Re-export types from interfaces for convenience
export type {
  CartItemData,
  CustomerData,
  MenuItemData,
  CategoryData,
  ComponentData,
  Location,
} from '../interfaces';