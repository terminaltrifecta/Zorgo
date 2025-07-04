import type { 
  OrderedItem, 
  CartItemDataStaging, 
  ComponentSelection,
  MenuItemData,
  MenuItemDataStaging,
  CustomerData,
  CustomerDataStaging,
  CartDataStaging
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
 * Convert an old OrderedItem to new CartItemDataStaging format
 */
export const orderItemToCartItemStaging = (
  orderedItem: OrderedItem
): CartItemDataStaging => {
  // Convert modifications to components
  const components: ComponentSelection[] = orderedItem.modifications.map(mod => ({
    component_id: mod.modification_id,
    component_name: mod.modification,
    quantity: 1, // Default quantity for modifications
    price: dollarsTocents(mod.price)
  }));

  return {
    item_id: orderedItem.item_id,
    item_name: orderedItem.name,
    quantity: orderedItem.quantity,
    base_price: dollarsTocents(orderedItem.price),
    comments: orderedItem.comments || undefined,
    components
  };
};

/**
 * Convert an array of OrderedItems to CartDataStaging format
 */
export const orderedItemsToCartDataStaging = (
  orderedItems: OrderedItem[]
): CartDataStaging => {
  return {
    items: orderedItems.map(orderItemToCartItemStaging)
  };
};

/**
 * Convert old MenuItemData to new MenuItemDataStaging format
 */
export const menuItemToStaging = (
  menuItem: MenuItemData
): MenuItemDataStaging => {
  return {
    item_id: menuItem.item_id,
    franchise_id: menuItem.franchise_id,
    name: menuItem.name,
    base_price: dollarsTocents(menuItem.price),
    item_status_id: menuItem.item_status_id,
    category_id: menuItem.category_id,
    image: menuItem.image,
    available_components: [] // Will be populated from components API
  };
};

/**
 * Convert old CustomerData to new CustomerDataStaging format
 */
export const customerToStaging = (
  customer: CustomerData
): CustomerDataStaging => {
  return {
    customer_id: customer.customer_id,
    first_name: customer.first_name,
    last_name: customer.last_name,
    phone_number: customer.phone_number,
    email: customer.email,
    points: customer.points
  };
};

/**
 * Convert new CustomerDataStaging to old CustomerData format
 */
export const customerFromStaging = (
  customer: CustomerDataStaging
): CustomerData => {
  return {
    customer_id: customer.customer_id,
    first_name: customer.first_name || "",
    last_name: customer.last_name || "",
    phone_number: customer.phone_number,
    email: customer.email,
    points: customer.points
  };
};

/**
 * Calculate total price for a staging cart item including components
 */
export const calculateCartItemTotal = (cartItem: CartItemDataStaging): number => {
  const baseTotal = cartItem.base_price * cartItem.quantity;
  const componentsTotal = cartItem.components.reduce((sum, component) => {
    return sum + (component.price * component.quantity);
  }, 0);
  return baseTotal + componentsTotal;
};

/**
 * Calculate total price for entire cart in cents
 */
export const calculateCartTotal = (cart: CartDataStaging): number => {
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
  customer: CustomerDataStaging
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
export const validateCartItemStaging = (item: CartItemDataStaging): boolean => {
  return !!(
    item.item_id &&
    item.item_name &&
    item.quantity > 0 &&
    item.base_price >= 0 &&
    Array.isArray(item.components)
  );
};

/**
 * Validate that a cart has all required staging fields
 */
export const validateCartStaging = (cart: CartDataStaging): boolean => {
  return !!(
    cart.items &&
    Array.isArray(cart.items) &&
    cart.items.length > 0 &&
    cart.items.every(validateCartItemStaging)
  );
};