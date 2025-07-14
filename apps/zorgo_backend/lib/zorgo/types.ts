// apps/zorgo_backend/lib/zorgo/types.ts

export interface Modification {
  modification_id: number;
  name: string;
  price: number;
}

export interface OrderedItem {
  item_id: number;
  name: string;
  quantity: number;
  price: number;
  comments?: string;
  modifications: Modification[];
}

export interface Customer {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
}

export interface Franchise {
  franchise_id: string;
  name: string;
  receipt_image_url?: string;
}

export interface Location {
  location_id: number;
  location_name: string;
}

export interface Order {
  order_id: number;
  customer: Customer;
  location: Location;
  franchise: Franchise;
  orderItems: OrderedItem[];
  readyTime: string;
  paymentStatus?: string;
  total: number;
}
