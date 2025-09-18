import { store } from "../redux/store";
import {
  Customer,
  Order,
  OrderItem,
  OrderComponent,
  Component,
  RuleSelection,
  Selection,
} from "@zorgo/shared"; // Reference new interfaces globally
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
      .schema("public")
      .from("orders")
      .select(`
        order_id,
        location_id,
        time_placed,
        order_status,
        customer_id,
        customers (
          customer_id,
          first_name,
          last_name,
          phone_number,
          email
        )
      `)
      .eq("location_id", location_id)
      .eq("order_status", status_id);

    if (error || !orders) {
      throw new Error("Error fetching orders: " + error?.message);
    }

    const order_ids: number[] = orders.map((order) => order.order_id);

    const { orderedItemsData, itemComponentsData } =
      await getRawOrderItemsData(order_ids);

    return formatNewOrderData({
      ordersData: orders,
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
    // Fetch single order with customer info
    const { data: orders, error } = await supabase
      .schema("public")
      .from("orders")
      .select(`
        order_id,
        location_id,
        method_id,
        type_id,
        requested_time,
        time_placed,
        order_status,
        customers (
          customer_id,
          first_name,
          last_name,
          phone_number,
          email
        )
      `)
      .eq("order_id", order_id);

    if (error || !orders) {
      throw new Error("Error fetching single order: " + error?.message);
    }

    const { orderedItemsData, itemComponentsData } =
      await getRawOrderItemsData([order_id]);

    return formatNewOrderData({
      ordersData: orders,
      orderedItemsData,
      itemComponentsData,
    });
  } catch (error) {
    console.error("Error fetching single order:", error);
    return [];
  }
}

//this function fetches the raw order items and component selections
async function getRawOrderItemsData(orderIds: number[]) {
  try {
    // Fetch order items with item details
    const { data: orderedItemsData, error: orderedItemsError } = await supabase
      .schema("staging")
      .from("order_items")
      .select(
        `
        order_item_id,
        order_id,
        item_id,
        quantity,
        price_at_order,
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

    let itemComponentsData = null;
    let componentsError = null;

    // Only query for component details if we have ordered item IDs
    if (orderedItemIds.length > 0) {
      const result = await supabase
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
        rule_id,
        components:components ( 
          id,
          name,
          component_type_id,
          serving_weight,
          in_container,
          price_per_serving
        )
      `
      )
      .in("ordered_item_id", orderedItemIds);
      
      itemComponentsData = result.data;
      componentsError = result.error;
    } else {
      // No ordered items, so no component data
      itemComponentsData = [];
    }

    if (componentsError) {
      console.warn(
        "Error fetching component selections: " + componentsError.message
      );
    }

    return { orderedItemsData, itemComponentsData };
  } catch (error) {
    throw new Error("Error fetching raw order items data: " + error);
  }
}

//this function formats all the data according to new interfaces and returns an array of Order
function formatNewOrderData({
  ordersData,
  orderedItemsData,
  itemComponentsData,
}: any): Order[] {
  return ordersData.map((orderData: any) => {
    const orderItems: OrderItem[] = orderedItemsData
      .filter((item: any) => item.order_id === orderData.order_id)
      .map((item: any) => {
        const itemDetails = Array.isArray(item.items)
          ? item.items[0]
          : item.items;

        // Map components to OrderComponent format
        const orderComponents: OrderComponent[] = itemComponentsData
          ?.filter(
            (detail: any) => detail.ordered_item_id === item.order_item_id
          )
          .map((detail: any): OrderComponent => {
            const component = Array.isArray(detail.components)
              ? detail.components[0]
              : detail.components;
            
            return {
              component_id: component?.id || detail.component_id,
              servings_per_item: detail.quantity_servings || 0,
              is_base: false, // Determine based on rule or default logic
              price_per_serving: detail.price_per_serving_at_order || 0,
              rule_id: detail.rule_id,
              upcharge: detail.upcharge_at_order || 0,
            };
          }) || [];

        // Create empty rule selections for now (can be populated if needed)
        const ruleSelections: RuleSelection[] = [];

        return {
          item_id: item.item_id,
          quantity: item.quantity || 1,
          price: item.price || 0, // Final calculated price from order_items
          components: orderComponents,
          selections: ruleSelections,
        };
      });

    const customer: Customer = {
      customer_id: orderData.customers?.customer_id,
      first_name: orderData.customers?.first_name || "",
      last_name: orderData.customers?.last_name || "",
      phone: orderData.customers?.phone_number || "",
      email: orderData.customers?.email,
    };

    return {
      order_id: orderData.order_id, // Add order_id for compatibility with existing code
      customer,
      location_id: orderData.location_id,
      method_id: orderData.method_id || 1, // Default to POS if not specified
      type_id: orderData.type_id || 1, // Default to pickup if not specified
      items: orderItems,
      requested_time: orderData.requested_time,
      time_placed: orderData.time_placed || new Date().toISOString(), // Add time_placed for sorting
      order_status: orderData.order_status || 1, // Add order_status for status management
    } as Order & { order_id: number; time_placed: string; order_status: number };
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
      .schema("public")
      .from("supplier_orders")
      .select("id, created_at, supplier:suppliers(name)")
      .eq("id", order_id)
      .single();

    if (orderError || !orderData) {
      throw new Error(orderError?.message || "Supplier order not found");
    }

    const { data: itemsData, error: itemsError } = await supabase
      .schema("public")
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
