/**
 * Shared Components
 * 
 * React components used across Zorgo apps
 */

// =================================================================
// Receipt Components
// =================================================================

// Main Receipt Component
export { default as Receipt } from './Receipt';

// Receipt Sub-components
export { default as CustomerInfo } from './ReceiptComponents/customerInfo';
export { default as DateTime } from './ReceiptComponents/dateTime';
export { default as ItemList } from './ReceiptComponents/itemList';
export { default as OrderNumber } from './ReceiptComponents/orderNumber';

// Receipt component registry (for dynamic rendering)
export * from './ReceiptComponents/registry';

// Receipt colors/theming
export * from './ReceiptComponents/colors';

// Settings Components
export { default as SettingsLayout } from './mobile/SettingsPageComponents/SettingsLayout';
export { default as SettingsList } from './mobile/SettingsPageComponents/SettingsList';
export { default as SettingsItem } from './mobile/SettingsPageComponents/SettingsItem';
export { default as ScreenDivider } from './mobile/SettingsPageComponents/ScreenDivider';
export { default as PageTwoColumn } from './mobile/SettingsPageComponents/PageTwoCol';
export { default as PrinterSummary } from './mobile/SettingsPageComponents/PrinterSummary';
export { default as LocationSelect } from './mobile/SettingsPageComponents/LocationSelect';
export { default as SettingsTextInput } from './mobile/SettingsPageComponents/SettingsTextInput';
export { default as UserBlock } from './mobile/SettingsPageComponents/UserBlock';
export { Image } from './Image';