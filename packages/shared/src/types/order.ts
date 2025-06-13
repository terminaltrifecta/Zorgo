export interface OrderedItemData {
  item_id: number;
  quantity: number;
  comments?: string;
  modifications: { modification_id: number }[];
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
