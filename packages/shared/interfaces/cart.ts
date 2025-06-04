// Cart and Menu Item Interfaces

export interface ModificationData {
  modification_id: number;
  modification: string;
  location_id: number;
  price: number;
  category_id: number;
  item_id: number;
}

export interface OrderedItemData {
  item_name: string;
  item_id: number;
  price: number;
  quantity: number;
  modifications: ModificationData[];
  comments: string;
}

export interface CartState {
  value: OrderedItemData[];
}

export interface MenuItemData {
  item_id: number;
  franchise_id: number;
  name: string;
  price: number;
  ingredients: any; // or a more specific type if known
  status_id: number;
  category_id: number;
}

export interface CategoryData {
  category_id: number;
  name: string;
  location_id: number;
}

export interface PopularityItem {
  item_id: number;
  total_quantity: number;
  items: MenuItemData; // Matches the items table structure
}
