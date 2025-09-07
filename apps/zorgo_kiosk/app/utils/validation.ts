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
