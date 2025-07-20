import { InterfaceType } from "react-native-star-io10";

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

// Menu Interfaces

export interface MenuItem {
  itemId: number;
  name: string;
  basePrice: number;
  defaultComponents: Component[];
  customizationRules: any[];
}

// Order interfaces

export interface Component {
  componentId: number;
  quantityServings: number;
  isBaseComponent: boolean;
  ruleId?: number; //rule that this component is associated with
}

export interface Item {
  itemId: number;
  quantity: number;
  price: number;
  components: Component[];
  attachedItems?: Item[];
  notes?: string;
}

export interface Customer {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
}

export interface Order {
  customer: Customer;
  locationId: number;
  methodId: number; //method of ordering (kiosk, pos, etc)
  typeId: number; //what type of order (delivery, pickup, dine-in)
  items: Item[];
}