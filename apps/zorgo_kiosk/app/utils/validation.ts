/**
 * Validates if customer information is complete and valid
 */
export const validateCustomer = (customer: {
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
