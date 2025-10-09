import { RECEIPT_COLORS, ReceiptColor } from '../components/receiptComponents/colors';

// Utility function to parse size values that might come as strings with 'px' suffix
const parseSizeValue = (value: any, defaultValue: number = 0): number => {
  if (typeof value === 'string') {
    // Remove 'px' suffix if present and convert to number
    return parseFloat(value.replace('px', '')) || defaultValue;
  }
  return value || defaultValue;
};

export const parseReceiptStyles = (props: any) => {
  // Handle fontSize that might come as "14px" from database
  const fontSize = parseSizeValue(props.fontSize, 14);

  // Ensure fontWeight is a string (React Native expects string for fontWeight)
  const fontWeight = props.fontWeight?.toString() || "400";

  return {
    fontSize,
    textAlign: props.alignment === "center" ? "center" : props.alignment === "right" ? "right" : "left" as any,
    fontWeight,
    color: RECEIPT_COLORS[props.textColor as ReceiptColor] || RECEIPT_COLORS.black
  };
};

// Export utility for other components that might need size parsing
export { parseSizeValue };