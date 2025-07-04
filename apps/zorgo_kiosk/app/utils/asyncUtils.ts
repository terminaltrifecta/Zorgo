import { getStoreState } from "./storeUtils";
import { CustomerData, Modification, Order, OrderedItem } from "../interfaces";
import { setOldOrders, addNewOrder } from "../redux/slices/orderSlice";
import { supabase } from "../supabase/supabase";
import { PaymentIntentParams, processPayment } from "./stripeTerminal";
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
      .from("ordered_items")
      .select(
        `
        ordered_item_id,

        order_id,
        comments,
        quantity,
        items (
          item_id,
          name,
          price
        ),
        ordered_item_id,
        modified_ordered_items (
          modification_id,
          modifications (
            modification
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
        .from("modified_ordered_items")
        .select(
          `
          modification_id,
          ordered_item_id,
          modifications(*),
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
        const itemDetails = Array.isArray(item.items)
          ? item.items[0]
          : item.items;

        const itemModifications = modificationsData
          ?.filter((modification: any) => {
            return item.ordered_item_id === modification.ordered_item_id;
          })
          .map((modification: any): Modification => {
            return {
              modification_id: modification.modification_id,
              modification: modification.modifications.modification,
              price: modification.modifications.price,
            };
          });

        return {
          ordered_item_id: item.ordered_item_id,
          comments: item.comments || null,
          quantity: item.quantity || null,
          name: itemDetails?.name || null,
          price: itemDetails?.price || null,
          base_item_id: itemDetails?.item_id || null,
          category_id: itemDetails?.category_id || 0, // Default to 0 if not available
          modifications: itemModifications || [],
        } as OrderedItem;
      });

    const customerData: CustomerData = {
      customer_id: orderData.customers.customer_id,
      first_name: orderData.customers.first_name || "",
      last_name: orderData.customers.last_name || "",
      phone_number: orderData.customers.phone_number,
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

// Add this function to calculate payment amount from order
export function createPaymentParamsFromOrder(
  order:
    | Order
    | {
        items: OrderedItem[];
        customer: {
          first_name?: string;
          last_name?: string;
          phone_number: string;
          customer_id?: number;
        };
      },
  franchiseId?: number
): PaymentIntentParams {
  // Convert OrderedItem[] to OrderedItemData[] format expected by backend
  const cart: OrderedItemData[] = order.items.map((item) => ({
    item_name: item.name,
    item_id: item.base_item_id,
    price: item.price,
    quantity: item.quantity,
    comments: item.comments || "",
    modifications: (item.modifications || []).map((mod) => ({
      modification_id: mod.modification_id,
      modification: mod.modification,
      location_id: location_id || 0,
      price: mod.price || 0,
      category_id: mod.category_id || 0,
      item_id: mod.item_id || item.base_item_id,
    })),
  }));

  // If it's a full Order type, use its location_id, otherwise use the selected location from state
  const location_id =
    "location_id" in order
      ? order.location_id
      : getStoreState().restaurant.SelectedLocation?.location_id;

  if (!location_id) {
    throw new Error("No location ID available");
  }

  return {
    cart: cart,
    time: 15,
    location: location_id,
    promoCode: undefined, // POS doesn't support promo codes yet
    paymentType: "POS", // Explicitly set payment type for POS transactions
    franchiseId: franchiseId, // Should be passed from restaurant state
    firstName: order.customer.first_name || "",
    lastName: order.customer.last_name || "",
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
