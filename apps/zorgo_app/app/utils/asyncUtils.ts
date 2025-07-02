import { store } from "../redux/store";
import { CustomerData, Modification, Order, OrderedItem } from "../interfaces";
import { setOldOrders, addNewOrder } from "../redux/slices/orderSlice";
import { supabase } from "../supabase/supabase";
import { PaymentIntentParams, processPayment } from "./stripeTerminal";
import { SupplierOrderItemPrint, SupplierOrderPrint } from "@zorgo/shared";
import type { OrderedItemData } from "@zorgo/shared";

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
      .eq("status_id", status_id); //id for completed orders

    if (error || !orders) {
      throw new Error("Error fetching order IDs: " + error?.message);
    }

    const order_ids: number[] = orders.flatMap((order) => order.order_id);

    const { ordersData, orderedItemsData, modificationsData } =
      await getRawOrderData(order_ids);

    return formatOrderData({
      ordersData,
      orderedItemsData,
      modificationsData,
    });
  } catch (error) {
    console.error("Error fetching order objects:", error);
    return [];
  }
}

export async function fetchSingleOrder(order_id: number): Promise<Order[]> {
  try {
    const { ordersData, orderedItemsData, modificationsData } =
      await getRawOrderData([order_id]);

    return formatOrderData({
      ordersData,
      orderedItemsData,
      modificationsData,
    });
  } catch (error) {
    console.error("Error fetching single order:", error);
    return [];
  }
}

//this function fetches the raw orders, items, and modifications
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
        status_id,
        location_id,
        customers (
          customer_id,
          first_name,
          last_name,
          email,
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
      .from("ordered_items")
      .select(
        `
        ordered_item_id,
        order_id,
        comments,
        quantity,
        menu_items (  
          item_id,
          name,
          price
        ),
        ordered_modifications (
          modification_id,
          modifications:menu_modifications (
            modification,
            price
          )
        )

      `
      )
      .in("order_id", orderIds);
    if (orderedItemsError || !orderedItemsData) {
      throw new Error(
        "Error fetching ordered items: " + orderedItemsError?.message
      );
    }

    //fetches modification data
    const { data: modificationsData, error: modificationsError } =
      await supabase
        .schema("staging")
        .from("ordered_modifications")
        .select(
          `
          modification_id,
          ordered_item_id,
          modifications:menu_modifications (
            modification,
            price
          ),
          ordered_items!inner (
            order_id
          )
        `
        )
        .in("ordered_items.order_id", orderIds);
    if (modificationsError) {
      console.warn(
        "Error fetching modifications: " + modificationsError.message
      );
    }

    return { ordersData, orderedItemsData, modificationsData };
  } catch (error) {
    throw new Error("Error fetching raw data: " + error);
  }
}

//this function formats all the data in an easy to manage manner and returns an array of Order
function formatOrderData({
  ordersData,
  orderedItemsData,
  modificationsData,
}: any): Order[] {
  return ordersData.map((orderData: any) => {
    const orderItems = orderedItemsData
      .filter((item: any) => item.order_id === orderData.order_id)
      .map((item: any) => {
        const itemDetails = Array.isArray(item.menu_items)
          ? item.menu_items[0]
          : item.menu_items;

        const itemModifications = modificationsData
          ?.filter((modification: any) => {
            return item.ordered_item_id === modification.ordered_item_id;
          })
          .map((modification: any): Modification => {
            return {
              modification_id: modification.modification_id,
              modification: modification.modifications.modification,
              price: modification.modifications.price,
              category_id: modification.modifications.category_id,
              item_id: modification.modifications.item_id,
            };
          });

        return {
          ordered_item_id: item.ordered_item_id,
          comments: item.comments || null,
          quantity: item.quantity || null,
          name: itemDetails?.name || null,
          price: itemDetails?.price || null,
          item_id: itemDetails?.item_id || null,
          modifications: itemModifications || [],
        } as OrderedItem;
      });

    const customerData: CustomerData = {
      customer_id: orderData.customers.customer_id,
      first_name: orderData.customers.first_name || "",
      last_name: orderData.customers.last_name || "",
      email: orderData.customers.email || "",
      phone_number: orderData.customers.phone_number || "",
    };

    return {
      order_id: orderData.order_id,
      items: orderItems,
      time_placed: orderData.time_placed,
      time_requested: orderData.time_requested ?? 0,
      location_id: orderData.location_id,
      order_status_id: orderData.status_id,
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
// Add this function to calculate payment amount from order
export function createPaymentParamsFromOrder(
  order: Order,
  franchiseId?: number
): PaymentIntentParams {
  // Convert OrderedItem[] to OrderedItemData[] format expected by backend
  const cart: OrderedItemData[] = order.items.map((item) => ({
    item_name: item.name,
    item_id: item.item_id,
    price: item.price,
    quantity: item.quantity,
    comments: item.comments || "",
    modifications: (item.modifications || []).map((mod) => ({
      modification_id: mod.modification_id,
      modification: mod.modification,
      location_id: order.location_id,
      price: mod.price,
      category_id: mod.category_id,
      item_id: mod.item_id,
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
