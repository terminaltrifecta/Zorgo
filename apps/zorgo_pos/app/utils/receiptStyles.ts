import { RECEIPT_COLORS, ReceiptColor } from '../components/receiptComponents/colors';

export const parseReceiptStyles = (props: any) => {
  return {
    fontSize: props.fontSize || 14,
    textAlign: props.alignment === "center" ? "center" : props.alignment === "right" ? "right" : "left" as any,
    fontWeight: props.fontWeight?.toString() || "400" as any,
    color: RECEIPT_COLORS[props.textColor as ReceiptColor] || RECEIPT_COLORS.black
  };
};