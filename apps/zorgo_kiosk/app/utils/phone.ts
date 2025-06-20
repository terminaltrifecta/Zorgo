/**
 * Formats phone number digits with underscores for missing digits
 * Used in CustomKeypad to show input progress
 */
export const formatPhoneNumber = (digits: string): string => {
  // Remove any non-digit characters that might have slipped in
  const cleaned = digits.replace(/[^0-9]/g, "");

  // Dynamically build the mask as the user types so we do NOT show placeholders
  if (cleaned.length === 0) return "";
  if (cleaned.length < 4) return `(${cleaned}`; // 1-3 digits – we are inside area code
  if (cleaned.length < 7) {
    // 4-6 digits – close area code and start exchange
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
  }
  // 7-10 digits – full format
  return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
};

/**
 * Formats a complete phone number for display
 * Used in checkout and other display contexts
 */
export const formatPhoneDisplay = (phone: string | number): string => {
  const phoneStr = String(phone);
  return phoneStr.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3");
};
