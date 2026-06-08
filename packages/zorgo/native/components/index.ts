/**
 * Shared Components
 *
 * React components used across Zorgo apps
 */

// =================================================================
// Receipt Components
// =================================================================

// Main Receipt Component
export { default as Receipt } from "./Receipt";

// Receipt Sub-components
export { default as CustomerInfo } from "./ReceiptComponents/customerInfo";
export { default as DateTime } from "./ReceiptComponents/dateTime";
export { default as ItemList } from "./ReceiptComponents/itemList";
export { default as OrderNumber } from "./ReceiptComponents/orderNumber";

// Receipt component registry (for dynamic rendering)
export * from "./ReceiptComponents/registry";

// Receipt colors/theming
export * from "./ReceiptComponents/colors";

export { Image } from "./Image";

// Modal Components
export { default as ModalBase } from "./Modal/ModalBase";

// Input Components
export { default as NumericInputPad } from "./NumericInputPad";
export { default as NumpadKey } from "./NumpadKey";
export { default as Button } from "./Button";

// NativeWind-safe scroll seam (working refs under jsxImportSource)
export { default as NativeWindScrollView } from "./NativeWindScrollView";

// Table Components
export { TableBlock } from "./tables/TableBlock";
export { TableCanvas } from "./tables/TableCanvas";
