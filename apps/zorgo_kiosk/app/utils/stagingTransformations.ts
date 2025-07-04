import type { 
  OrderedItem, 
  CartItemData, 
  ComponentSelection,
  MenuItemData,
  CustomerData,
  CartData
} from "../interfaces";

/**
 * Utility functions for transforming data between old and new staging formats
 */

// Price conversion utilities
export const dollarsTocents = (dollars: number): number => {
  return Math.round(dollars * 100);
};

export const centsToDollars = (cents: number): number => {
  return cents / 100;
};

/**
 * Convert an old OrderedItem to new CartItemData format
 */
export const orderItemToCartItemStaging = (
  orderedItem: OrderedItem
): CartItemData => {
  // Convert modifications to components
  const components: ComponentSelection[] = orderedItem.modifications.map(mod => ({
    component_id: mod.modification_id,
    component_name: mod.modification,
    quantity: 1, // Default quantity for modifications
    price: dollarsTocents(mod.price)
  }));

  return {
    base_item_id: orderedItem.base_item_id,
    item_name: orderedItem.name,
    quantity: orderedItem.quantity,
    base_price: dollarsTocents(orderedItem.price),
    comments: orderedItem.comments || undefined,
    components
  };
};

/**
 * Convert an array of OrderedItems to CartData format
 */
export const orderedItemsToCartDataStaging = (
  orderedItems: OrderedItem[]
): CartData => {
  return {
    items: orderedItems.map(orderItemToCartItemStaging)
  };
};

// Note: MenuItemData transformation no longer needed as we use the staging format directly

// Note: Customer data transformation no longer needed as both formats use the same interface

/**
 * Calculate total price for a staging cart item including components
 */
export const calculateCartItemTotal = (cartItem: CartItemData): number => {
  const baseTotal = cartItem.base_price * cartItem.quantity;
  const componentsTotal = cartItem.components.reduce((sum, component) => {
    return sum + (component.price * component.quantity);
  }, 0);
  return baseTotal + componentsTotal;
};

/**
 * Calculate total price for entire cart in cents
 */
export const calculateCartTotal = (cart: CartData): number => {
  return cart.items.reduce((total, item) => {
    return total + calculateCartItemTotal(item);
  }, 0);
};

/**
 * Format phone number for staging API (ensure it's just digits)
 */
export const formatPhoneForStaging = (phone: string): string => {
  // Remove all non-digit characters
  return phone.replace(/\D/g, '');
};

/**
 * Create customer info object for staging API
 */
export const createCustomerInfoForStaging = (
  customer: CustomerData
): {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
} => {
  return {
    firstName: customer.first_name,
    lastName: customer.last_name,
    email: customer.email,
    phone: formatPhoneForStaging(customer.phone_number)
  };
};

/**
 * Validate that a cart item has all required staging fields
 */
export const validateCartItemStaging = (item: CartItemData): boolean => {
  return !!(
    item.base_item_id &&
    item.item_name &&
    item.quantity > 0 &&
    item.base_price >= 0 &&
    Array.isArray(item.components)
  );
};

/**
 * Validate that a cart has all required staging fields
 */
export const validateCartStaging = (cart: CartData): boolean => {
  return !!(
    cart.items &&
    Array.isArray(cart.items) &&
    cart.items.length > 0 &&
    cart.items.every(validateCartItemStaging)
  );
};