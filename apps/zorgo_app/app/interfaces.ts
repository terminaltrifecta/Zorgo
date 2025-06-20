import { InterfaceType } from "react-native-star-io10";

//interface for items table in supabase
export interface MenuItemData {
  item_id: number;
  category_id: number;
  name: string;
  price: number;
  description?: string;
  ingredients?: number[];
}

//interface for the categories table in supabase
export interface CategoryData {
  category_id: number;
  name: string;
}

export interface CustomerData {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
}

export interface OrderedItem {
  ordered_item_id?: number;
  item_id: number;
  name: string;
  price: number;
  quantity: number;
  comments?: string;
  modifications?: Modification[];
}

export interface Modification {
  modification_id: number;
  category_id: number;
  item_id: number;
  modification: string;
  price: number;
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

export interface LocationData {
  location_id: number;
  location_name: string;
  address: string;
  franchise_id: number;
}

export interface FranchiseData {
  franchise_id: number;
  name: string;
  locations?: LocationData[];
}

export interface SupabaseUser {
  id: string;
  email: string;
  user_metadata?: {
    full_name?: string;
    avatar_url?: string;
  };
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatar_url?: string;
  app_metadata?: any;
  user_metadata?: any;
}

export interface ProfileData {
  id: string;
  full_name?: string;
  avatar_url?: string;
  website?: string;
  updated_at?: string;
}

export interface EmployeeData {
  employee_id: number;
  user_id: string;
  location_id: number;
  first_name: string;
  last_name: string;
  role: string;
  hire_date?: string;
  hourly_wage?: number;
  active: boolean;
}

export interface ScheduledHour {
  scheduled_hour_id: number;
  employee_id: number;
  start_time: string;
  end_time: string;
  date: string;
  approved: boolean;
}

export interface AppSettings {
  theme: "light" | "dark";
  notifications: boolean;
  autoprint: boolean;
  soundEnabled: boolean;
}

export interface constants {
  completeOrderId: 7;
}

export interface IngredientData {
  ingredient_id: number;
  name: string;
}

export interface ModificationData {
  modification_id: number;
  modification: string;
  price: number;
  category_id?: number;
  item_id?: number;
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
