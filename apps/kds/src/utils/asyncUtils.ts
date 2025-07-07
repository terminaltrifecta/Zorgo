import { supabase } from "../lib/supabase";
import type { Order, OrderedItem, ComponentSelection, CustomerData } from "../types/interfaces";

// Fetch all orders (status/location filter) and build complete order objects
export async function fetchOrderObjects({ status_id, location_id }: { status_id: number; location_id: number }): Promise<Order[]> {
  try {
    const { data: orders, error } = await supabase
      .schema("staging")
      .from("orders")
      .select("order_id")
      .eq("location_id", location_id)
      .eq("order_status", status_id);

    if (error || !orders) {
      throw new Error("Error fetching order IDs: " + error?.message);
    }

    const order_ids: number[] = orders.flatMap((o: any) => o.order_id);

    const { ordersData, orderedItemsData, itemComponentsData } = await getRawOrderData(order_ids);
    return formatOrderData({ ordersData, orderedItemsData, itemComponentsData });
  } catch (err) {
    console.error("fetchOrderObjects error", err);
    return [];
  }
}

export async function fetchSingleOrder(order_id: number): Promise<Order[]> {
  try {
    const { ordersData, orderedItemsData, itemComponentsData } = await getRawOrderData([order_id]);
    return formatOrderData({ ordersData, orderedItemsData, itemComponentsData });
  } catch (err) {
    console.error("fetchSingleOrder error", err);
    return [];
  }
}

async function getRawOrderData(orderIds: number[]) {
  // Orders
  const { data: ordersData, error: ordersError } = await supabase
    .schema("staging")
    .from("orders")
    .select(
      `order_id, time_placed, time_requested, order_status, location_id, customers ( customer_id, first_name, last_name, phone_number )`
    )
    .in("order_id", orderIds);
  if (ordersError || !ordersData) {
    throw new Error("Error fetching orders: " + ordersError?.message);
  }

  // Items
  const { data: orderedItemsData, error: itemsError } = await supabase
    .schema("staging")
    .from("order_items")
    .select(
      `order_item_id, order_id, comments, quantity, items ( item_id, name, price )`
    )
    .in("order_id", orderIds);
  if (itemsError || !orderedItemsData) {
    throw new Error("Error fetching ordered items: " + itemsError?.message);
  }

  // Components
  const orderedItemIds = orderedItemsData.map((i: any) => i.order_item_id);
  const { data: itemComponentsData, error: compsError } = await supabase
    .schema("staging")
    .from("order_item_details")
    .select(
      `order_component_modification_id, ordered_item_id, component_id, quantity_servings, price_per_serving_at_order, upcharge_at_order, components ( name )`
    )
    .in("ordered_item_id", orderedItemIds);
  if (compsError) {
    console.warn("Error fetching component selections: " + compsError.message);
  }

  return { ordersData, orderedItemsData, itemComponentsData };
}

function formatOrderData({ ordersData, orderedItemsData, itemComponentsData }: any): Order[] {
  return ordersData.map((o: any) => {
    const orderItems: OrderedItem[] = orderedItemsData
      .filter((i: any) => i.order_id === o.order_id)
      .map((it: any) => {
        const itemDetails = Array.isArray(it.items) ? it.items[0] : it.items;
        const components: ComponentSelection[] | undefined = itemComponentsData
          ?.filter((d: any) => d.ordered_item_id === it.order_item_id)
          .map((d: any) => {
            const unitPriceCents = (d.price_per_serving_at_order || 0) + (d.upcharge_at_order || 0);
            return {
              component_id: d.component_id,
              component_name: Array.isArray(d.components) ? d.components[0]?.name : d.components?.name,
              quantity: d.quantity_servings || 0,
              unit_price: unitPriceCents,
              total_price: unitPriceCents * (d.quantity_servings || 0),
              rule_id: 0,
              group_name: "",
            } as ComponentSelection;
          });
        return {
          ordered_item_id: it.order_item_id,
          comments: it.comments || null,
          quantity: it.quantity || null,
          name: itemDetails?.name || null,
          price: itemDetails?.price || null,
          item_id: itemDetails?.item_id || null,
          components: components || [],
        } as OrderedItem;
      });

    const customer: CustomerData = {
      customer_id: o.customers.customer_id,
      first_name: o.customers.first_name,
      last_name: o.customers.last_name,
      phone_number: o.customers.phone_number,
    };

    return {
      order_id: o.order_id,
      items: orderItems,
      time_placed: o.time_placed,
      time_requested: o.time_requested ?? 0,
      location_id: o.location_id,
      order_status: o.order_status,
      customer,
    } as Order;
  });
} 