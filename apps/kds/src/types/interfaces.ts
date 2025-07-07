export interface CustomerData {
  customer_id?: number;
  first_name?: string;
  last_name?: string;
  phone_number: string;
  email?: string;
  points?: number;
}

export interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  rule_id: number;
  group_name: string;
}

export interface OrderedItem {
  ordered_item_id: number;
  comments: string | null;
  quantity: number;
  name: string;
  price: number;
  item_id: number;
  components: ComponentSelection[];
  category_id?: number;
}

export interface Order {
  order_id: number;
  items: OrderedItem[];
  time_placed: string;
  time_requested: number;
  order_status: number;
  location_id: number;
  customer: CustomerData;
} 