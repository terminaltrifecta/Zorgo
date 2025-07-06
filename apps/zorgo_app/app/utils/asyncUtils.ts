import { store } from "../redux/store";
import {
  CustomerData,
  ComponentSelection,
  Order,
  OrderedItem,
} from "../interfaces";
import { setOldOrders, addNewOrder } from "../redux/slices/orderSlice";
import { supabase } from "../supabase/supabase";
import { PaymentIntentParams, processPayment } from "./stripeTerminal";
import type { OrderedItemData } from "@zorgo/shared";
import { SupplierOrderItemPrint, SupplierOrderPrint } from "@zorgo/shared";

export async function fetchOrderObjects({
  status_id,
  location_id,
}: any): Promise<Order[]> {
  try {
    const { data: orders, error } = await supabase
      .schema("staging")
      .from("orders")
      .select("order_id")
      .eq("location_id", location_id)
      .eq("order_status", status_id); //id for completed orders

    if (error || !orders) {
      throw new Error("Error fetching order IDs: " + error?.message);
    }

    const order_ids: number[] = orders.flatMap((order) => order.order_id);

    const { ordersData, orderedItemsData, itemComponentsData } =
      await getRawOrderData(order_ids);

    return formatOrderData({
      ordersData,
      orderedItemsData,
      itemComponentsData,
    });
  } catch (error) {
    console.error("Error fetching order objects:", error);
    return [];
  }
}

export async function fetchSingleOrder(order_id: number): Promise<Order[]> {
  try {
    const { ordersData, orderedItemsData, itemComponentsData } =
      await getRawOrderData([order_id]);

    return formatOrderData({
      ordersData,
      orderedItemsData,
      itemComponentsData,
    });
  } catch (error) {
    console.error("Error fetching single order:", error);
    return [];
  }
}

//this function fetches the raw orders, items, and component selections
async function getRawOrderData(orderIds: number[]) {
  try {
    //fetches order data
    const { data: ordersData, error: ordersError } = await supabase
      .schema("staging")
      .from("orders")
      .select(
        `
        order_id,
        time_placed,
        time_requested,
        order_status,
        location_id,
        customers (
          customer_id,
          first_name,
          last_name,
          phone_number
        )
      `
      )
      .in("order_id", orderIds);
    if (ordersError || !ordersData) {
      throw new Error("Error fetching orders: " + ordersError?.message);
    }

    //fetches item data data
    const { data: orderedItemsData, error: orderedItemsError } = await supabase
      .schema("staging")
      .from("order_items")
      .select(
        `
        order_item_id,
        order_id,
        comments,
        quantity,
        items (  
          item_id,
          name,
          price
        )

      `
      )
      .in("order_id", orderIds);
    if (orderedItemsError || !orderedItemsData) {
      throw new Error(
        "Error fetching ordered items: " + orderedItemsError?.message
      );
    }

    // Fetch component selections per ordered item
    const orderedItemIds = orderedItemsData.map(
      (item: any) => item.order_item_id
    );

    const { data: itemComponentsData, error: componentsError } = await supabase
      .schema("staging")
      .from("order_item_details")
      .select(
        `
        order_component_modification_id,
        ordered_item_id,
        component_id,
        quantity_servings,
        price_per_serving_at_order,
        upcharge_at_order,
        components:components ( name )
      `
      )
      .in("ordered_item_id", orderedItemIds);

    if (componentsError) {
      console.warn(
        "Error fetching component selections: " + componentsError.message
      );
    }

    return { ordersData, orderedItemsData, itemComponentsData };
  } catch (error) {
    throw new Error("Error fetching raw data: " + error);
  }
}

//this function formats all the data in an easy to manage manner and returns an array of Order
function formatOrderData({
  ordersData,
  orderedItemsData,
  itemComponentsData,
}: any): Order[] {
  return ordersData.map((orderData: any) => {
    const orderItems = orderedItemsData
      .filter((item: any) => item.order_id === orderData.order_id)
      .map((item: any) => {
        const itemDetails = Array.isArray(item.items)
          ? item.items[0]
          : item.items;

        const itemComponents: ComponentSelection[] | undefined =
          itemComponentsData
            ?.filter(
              (detail: any) => detail.ordered_item_id === item.ordered_item_id
            )
            .map((detail: any): ComponentSelection => {
              const unitPriceCents =
                (detail.price_per_serving_at_order || 0) +
                (detail.upcharge_at_order || 0);
              return {
                component_id: detail.component_id,
                component_name: Array.isArray(detail.components)
                  ? detail.components[0]?.name
                  : detail.components?.name,
                quantity: detail.quantity_servings || 0,
                unit_price: unitPriceCents,
                total_price: unitPriceCents * (detail.quantity_servings || 0),
                rule_id: 0,
                group_name: "",
              };
            });

        return {
          ordered_item_id: item.ordered_item_id,
          comments: item.comments || null,
          quantity: item.quantity || null,
          name: itemDetails?.name || null,
          price: itemDetails?.price || null,
          item_id: itemDetails?.item_id || null,
          components: itemComponents || [],
        } as OrderedItem;
      });

    const customerData: CustomerData = {
      customer_id: orderData.customers.customer_id,
      first_name: orderData.customers.first_name,
      last_name: orderData.customers.last_name,
      phone_number: orderData.customers.phone_number,
    };

    return {
      order_id: orderData.order_id,
      items: orderItems,
      time_placed: orderData.time_placed,
      time_requested: orderData.time_requested ?? 0,
      location_id: orderData.location_id,
      order_status: orderData.order_status,
      customer: customerData,
    } as Order;
  });
}

const testSupabaseConnection = async () => {
  try {
    const { data, error } = await supabase
      .from("your_table_name")
      .select("*")
      .limit(1);

    if (error) {
      console.log("Supabase connection failed:", error.message);
      return false;
    }

    console.log("Supabase connection successful");
    return true;
  } catch (err) {
    console.log("Error testing Supabase connection:", err);
    return false;
  }
};

export function createPaymentParamsFromOrder(
  order: Order,
  franchiseId?: number
): PaymentIntentParams {
  // Convert OrderedItem[] to OrderedItemData[] format expected by backend
  const cart: OrderedItemData[] = order.items.map((item) => ({
    item_id: item.item_id,
    quantity: item.quantity,
    comments: item.comments || undefined,
    modifications: (item.modifications || []).map((mod) => ({
      modification_id: mod.modification_id,
    })),
  }));

  return {
    cart: cart,
    time: 15,
    location: order.location_id,
    promoCode: undefined, // POS doesn't support promo codes yet
    paymentType: "POS", // Explicitly set payment type for POS transactions
    franchiseId: franchiseId, // Should be passed from restaurant state
    firstName: order.customer.first_name,
    lastName: order.customer.last_name,
    phone: order.customer.phone_number,
  };
}

export function calculateOrderTotal(order: Order): number {
  // Calculate subtotal - summing item prices and modifications
  const subtotal = order.items.reduce((sum, item) => {
    const basePrice = item.price * item.quantity;
    const modificationTotal =
      (item.modifications || []).reduce(
        (modSum, mod) => modSum + mod.price / 100,
        0
      ) * item.quantity; // Apply mods to quantity

    return sum + basePrice + modificationTotal;
  }, 0);

  const tax = subtotal * 0.06; // 6% tax
  const total = subtotal + tax;

  return total;
}

export async function fetchSingleSupplierOrder(
  order_id: number
): Promise<SupplierOrderPrint | null> {
  try {
    // Get supplier order with supplier join
    const { data: orderData, error: orderError } = await supabase
      .schema("staging")
      .from("supplier_orders")
      .select("id, created_at, supplier:suppliers(name)")
      .eq("id", order_id)
      .single();

    if (orderError || !orderData) {
      throw new Error(orderError?.message || "Supplier order not found");
    }

    const { data: itemsData, error: itemsError } = await supabase
      .schema("staging")
      .from("supplier_order_items")
      .select(
        "quantity, price_per_package, grams_per_package, ingredient:ingredients(name)"
      )
      .eq("order_id", order_id);

    if (itemsError || !itemsData) {
      throw new Error(itemsError?.message || "No items for supplier order");
    }

    const items: SupplierOrderItemPrint[] = itemsData.map((row: any) => ({
      ingredient_name: Array.isArray(row.ingredient)
        ? row.ingredient[0]?.name
        : row.ingredient?.name || "Ingredient",
      quantity: row.quantity,
      price_per_package: row.price_per_package,
      grams_per_package: row.grams_per_package,
    }));

    return {
      order_id: orderData.id,
      supplier_name: Array.isArray((orderData as any).supplier)
        ? (orderData as any).supplier[0]?.name
        : (orderData as any).supplier?.name || "Supplier",
      created_at: orderData.created_at,
      items,
    } as SupplierOrderPrint;
  } catch (err) {
    console.error("fetchSingleSupplierOrder error", err);
    return null;
  }
}
