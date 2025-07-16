/**
 * Validation utilities for various data types
 */

/**
 * Validates if customer information is complete and valid
 * For staging: phone number is always required, first/last name required for new customers
 */
export const validateCustomer = (customer: {
  first_name?: string;
  last_name?: string;
  phone_number?: string | number;
  customer_id?: number;
}): boolean => {
  const hasPhoneNumber = !!(customer.phone_number && String(customer.phone_number).trim());
  
  // If customer already exists (has customer_id), only phone is required
  if (customer.customer_id) {
    return hasPhoneNumber;
  }
  
  // For new customers, require phone + first/last name
  return !!(
    hasPhoneNumber &&
    customer.first_name?.trim() &&
    customer.last_name?.trim()
  );
};

/**
 * Validates if customer has sufficient info for new customer creation
 */
export const validateNewCustomer = (customer: {
  first_name?: string;
  last_name?: string;
  phone_number?: string | number;
}): boolean => {
  return !!(
    customer.first_name?.trim() &&
    customer.last_name?.trim() &&
    customer.phone_number &&
    String(customer.phone_number).trim()
  );
};

/**
 * Validates if a phone number has the correct format/length
 */
export const validatePhoneNumber = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10;
};

/**
 * Validates email format
 */
export const validateEmail = (email: string): boolean => {
  if (!email) return true; // Email is optional
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validates cart has items and minimum requirements
 */
export const validateCart = (cart: {
  items: Array<{
    quantity: number;
    base_price: number;
  }>;
}): { isValid: boolean; error?: string } => {
  if (!cart.items || cart.items.length === 0) {
    return { isValid: false, error: "Cart cannot be empty" };
  }

  const hasValidItems = cart.items.every(item => 
    item.quantity > 0 && 
    item.quantity <= 99 && 
    item.base_price > 0
  );

  if (!hasValidItems) {
    return { isValid: false, error: "Cart contains invalid items" };
  }

  return { isValid: true };
};

/**
 * Validates payment parameters before creating payment intent
 */
export const validatePaymentParams = (params: {
  cart: { items: any[] };
  locationId: string;
  franchiseId: number;
}): { isValid: boolean; error?: string } => {
  // Validate cart
  const cartValidation = validateCart(params.cart);
  if (!cartValidation.isValid) {
    return cartValidation;
  }

  // Validate location
  if (!params.locationId || params.locationId.trim() === "") {
    return { isValid: false, error: "Location ID is required" };
  }

  // Validate franchise
  if (!params.franchiseId || params.franchiseId <= 0) {
    return { isValid: false, error: "Valid franchise ID is required" };
  }

  return { isValid: true };
};

/**
 * Validates network connection status
 */
export const validateNetworkConnection = (): Promise<boolean> => {
  return new Promise((resolve) => {
    // Simple network check
    fetch('https://api.zorgotech.com/health', { method: 'HEAD' })
    .then(() => resolve(true))
    .catch(() => resolve(false));
  });
};

/**
 * Validates Stripe Terminal connection requirements
 */
export const validateStripeTerminalRequirements = (state: {
  sdkInitialized: boolean;
  connectedReader: any;
  locationId?: string | number;
}): { isValid: boolean; error?: string } => {
  if (!state.sdkInitialized) {
    return { isValid: false, error: "Stripe SDK not initialized" };
  }

  if (!state.connectedReader) {
    return { isValid: false, error: "No card reader connected" };
  }

  if (!state.locationId) {
    return { isValid: false, error: "Location not selected" };
  }

  return { isValid: true };
};

/**
 * Validates component/addon selection
 */
export const validateComponentSelection = (components: Array<{
  component_id: number;
  quantity: number;
  price: number;
}>): { isValid: boolean; error?: string } => {
  const hasValidComponents = components.every(comp => 
    comp.quantity > 0 && 
    comp.quantity <= 10 && 
    comp.price >= 0
  );

  if (!hasValidComponents) {
    return { isValid: false, error: "Invalid component selections" };
  }

  return { isValid: true };
};