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