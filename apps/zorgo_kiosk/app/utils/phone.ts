/**
 * Formats phone number digits with underscores for missing digits
 * Used in CustomKeypad to show input progress
 */
export const formatPhoneNumber = (digits: string): string => {
  // Pad with underscores to show the full format
  const padded = digits.padEnd(10, "_");

  // Format as (XXX) XXX-XXXX
  const areaCode = padded.slice(0, 3);
  const exchange = padded.slice(3, 6);
  const number = padded.slice(6, 10);

  return `(${areaCode}) ${exchange}-${number}`;
};

/**
 * Formats a complete phone number for display
 * Used in checkout and other display contexts
 */
export const formatPhoneDisplay = (phone: string | number): string => {
  const phoneStr = String(phone);
  return phoneStr.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3");
};
