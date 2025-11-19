import { SupabaseClient } from "@supabase/supabase-js";
import { Order, OrderItem } from "../interfaces";



export function calculateOrderTotal(order: Order) {
  const subtotal = order.items.reduce((total, item) => {
    // Calculate base item price
    const basePrice = item.price;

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

    const itemTotal = ((basePrice || 0) + selectionsTotal) * item.quantity;

    console.log(
      `Item ${item.item_id}: base=${basePrice}, selections=${selectionsTotal}, total=${itemTotal}`
    );

    return total + itemTotal;
  }, 0);

  return Math.floor(subtotal) as number;
}

export function calculateItemPrice(item: OrderItem): number {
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