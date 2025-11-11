import { SupabaseClient } from "@supabase/supabase-js";
import { Order, OrderItem } from "../interfaces";

export default function calculateItemPrice(item: OrderItem): number {
  // Calculate base item price
  const basePrice = item.price || 0; // if there are no items i guess

  // Add selection upcharges
  const selectionsTotal =
    item.selections?.reduce((ruleSum, ruleSelection) => {
      return (
        ruleSum +
        ruleSelection.selections.reduce((selSum, selection) => {
          return selSum + selection.upcharge;
        }, 0)
      );
    }, 0) || 0;

  const itemTotal = (basePrice + selectionsTotal) * item.quantity;

  return itemTotal;
}

export function calculateOrderTotal(order: Order): number {
  const subtotal = order.items.reduce(
    (total, item) => {
    return total + calculateItemPrice(item);
  }, 0);

  return Math.floor(subtotal);
}