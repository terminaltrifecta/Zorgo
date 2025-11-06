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
