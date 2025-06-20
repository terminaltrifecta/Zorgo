import { InterfaceType } from "react-native-star-io10";

//interface for items table in supabase
export interface MenuItemData {
  item_id?: number;
  franchise_id: number;
  name: string;
  price: number;
  ingredients?: any; // or a more specific type if known
  item_status_id: number;
  category_id: number;
  image?: string[];
}

//interface for the categories table in supabase
export interface CategoryData {
  category_id?: number;
  name: string;
}

export interface CustomerData {
  customer_id?: number;
  first_name: string;
  last_name: string;
  email?: string;
  points?: number;
  phone_number: string;
}

export interface OrderedItem {
  ordered_item_id: number;
  comments: string | null;
  quantity: number;
  name: string;
  price: number;
  item_id: number;
  modifications: Modification[];
  category_id: number;
  image?: string[];
}

export interface Modification {
  modification_id: number;
  modification: string;
  price: number;
  category_id?: number;
  item_id?: number;
}

export interface Order {
  order_id: number;
  items: OrderedItem[];
  time_placed: string;
  time_requested: number;
  order_status_id: number;
  location_id: number;
  customer: CustomerData;
}

export interface Location {
  location_id: number;
  location_name: string;
  franchise_id: number | null;
  user_id: string;
  force_close: boolean;
}

export interface User {
  user_id: string;
  first_name: string;
  last_name: string;
  phone_number: number;
  admin: boolean;
  pin: number;
}

export interface PromotionData {
  id?: number | null;
  created_at: string;
  name: string;
  description: string | null;
  promotion_type_id: number;
  discount_value: number;
  start_date: Date;
  end_date: Date;
  franchise_id: number | null;
  location_id?: number | null;
  item_id: number | null;
  customer_id: number | null;
}

export interface Printer {
  id: string; // Unique identifier for the printer (e.g., MAC address, IP)
  name: string; // Display name for the printer
  interfaceType: InterfaceType; // Connection type (Bluetooth, LAN, USB)
  model: string; // Printer model name
  status: "available" | "offline" | "error" | "printing"; // Current printer status
  ipAddress?: string; // Optional IP address for network printers
  macAddress?: string; // Optional MAC address
  errorMessage?: string; // Optional error message if status is 'error'
}

export interface PrinterSettings {
  interfaceType: InterfaceType | string;
  identifier: string;
}

// Default export for expo-router
export default {
  // Export an empty object to satisfy expo-router's requirement for default exports
};
