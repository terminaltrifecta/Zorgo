// Web-only entry point - excludes mobile-specific components with React Native code

export * from './constants';
export * from './interfaces';

// Web-safe stores
export { default as CartStore } from "./store/CartStore";
export * from "./store/CartStore";

export { default as MenuStore } from "./store/MenuStore";
export * from "./store/MenuStore";

export { default as OrderStore } from "./store/OrderStore";
export * from "./store/OrderStore";

export { default as LocationStore } from "./store/LocationStore";
export * from "./store/LocationStore";

export * from './lib';

// Receipt components only
export { default as Receipt } from './components/Receipt';
export { default as CustomerInfo } from './components/ReceiptComponents/customerInfo';
export { default as DateTime } from './components/ReceiptComponents/dateTime';
export { default as ItemList } from './components/ReceiptComponents/itemList';
export { default as OrderNumber } from './components/ReceiptComponents/orderNumber';
export * from './components/ReceiptComponents/registry';
export * from './components/ReceiptComponents/colors';
export { Image } from './components/Image';

export * from './utils';
