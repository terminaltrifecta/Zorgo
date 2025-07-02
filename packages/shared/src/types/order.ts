export interface OrderedItemData {
  item_id: number;
  quantity: number;
  comments?: string;
  modifications: Array<{
    modification_id: number;
  }>;
}

export interface PostData {
  location_id: number;
  time_requested: number;
  location: null;
  is_pickup: boolean;
  status_id: number;
  cart: OrderedItemData[];
  customer_id: number;
  promotion_id?: number | null;
}

export interface OrderData {
  order_id?: number;
  items: OrderedItemData[];
  time_placed?: string;
  time_requested?: number;
  order_status_id?: number;
  location_id: number;
  customer: {
    first_name: string;
    last_name: string;
    phone_number: string;
  };
}
