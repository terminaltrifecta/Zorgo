// this is where we register components and map them to what they're named in the database
// whenever you add a new component, you need to add it here

export { default as ITEM_LIST } from './itemList';
export { default as DATE_TIME } from './dateTime';
export { default as ORDER_NUMBER } from './orderNumber';
export { default as CUSTOMER_INFO } from './customerInfo';

// Also export lowercase versions in case the database uses different casing
export { default as item_list } from './itemList';
export { default as date_time } from './dateTime';
export { default as order_number } from './orderNumber';
export { default as customer_info } from './customerInfo';

// Additional components found in database
export { default as PAYMENT_METHOD } from "./paymentMethod";
export { default as DIVIDER } from './divider';
export { default as TOTALS_TABLE } from './totalsTable';
export { default as QR_CODE } from './qrCode';
export { default as PROMOTIONAL_MESSAGE } from './promotionalMessage';

// Lowercase versions
export { default as payment_method } from './paymentMethod';
export { default as divider } from './divider';
export { default as totals_table } from './totalsTable';
export { default as qr_code } from './qrCode';
export { default as promotional_message } from './promotionalMessage';
