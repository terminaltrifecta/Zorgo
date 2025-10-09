import { RECEIPT_COLORS, ReceiptColor } from '../components/receiptComponents/colors';

// Utility function to handle fontSize values that might come as strings from database
const parseFontSize = (fontSize: any): number => {
  if (typeof fontSize === 'string') {
    // Handle cases like "14px" from database
    return parseFloat(fontSize.replace('px', '')) || 14;
  }
  return fontSize || 14;
};

export const parseReceiptStyles = (props: any) => {
  return {
    fontSize: parseFontSize(props.fontSize),
    textAlign: props.alignment === "center" ? "center" : props.alignment === "right" ? "right" : "left" as any,
    fontWeight: props.fontWeight?.toString() || "400" as any,
    color: RECEIPT_COLORS[props.textColor as ReceiptColor] || RECEIPT_COLORS.black
  };
};