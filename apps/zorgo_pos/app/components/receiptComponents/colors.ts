export const RECEIPT_COLORS = {
  black: "#000000",
  primary: "#9933E9", // ZORGO_PURPLE
  secondary: "#000000"
} as const;

export type ReceiptColor = keyof typeof RECEIPT_COLORS;