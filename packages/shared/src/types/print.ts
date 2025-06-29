export interface SupplierOrderItemPrint {
  ingredient_name: string;
  quantity: number | null;
  price_per_package: number; // in cents
  grams_per_package: number;
}

export interface SupplierOrderPrint {
  order_id: number;
  supplier_name: string;
  created_at: string;
  items: SupplierOrderItemPrint[];
}

export interface PrintRequestPayload {
  printRequestId: number;
  locationId: number | string;
  orderId: number | string;
  is_supplier_order: boolean;
}
