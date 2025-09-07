import { supabase } from "../supabase/supabase";
import { CustomerData, CartItemData } from "../interfaces";

/**
 * Creates a customer info object suitable for the staging API endpoint.
 * @param customer The customer data from the Redux state.
 * @returns An object containing customer information.
 */
export function createCustomerInfoForStaging(customer: CustomerData): { [key: string]: string | undefined } {
  return {
    firstName: customer.first_name,
    lastName: customer.last_name,
    email: customer.email,
    phone: customer.phone_number.replace(/\D/g, ''), // Ensure phone is only digits
  };
}

/**
 * Transforms the client-side cart into the format expected by the staging payment intent endpoint.
 * @param items An array of cart items.
 * @returns A cart object with an items array.
 */
export function createCartForStaging(items: CartItemData[]): { items: any[] } {
  return {
    items: items.map(item => ({
      item_id: item.base_item_id,
      item_name: item.item_name,
      quantity: item.quantity,
      base_price: item.base_price, // Price in cents
      comments: item.comments,
      components: item.components.map(c => ({
        component_id: c.component_id,
        component_name: c.component_name,
        quantity: c.quantity,
        price: c.price, // Price in cents
      })),
    })),
  };
}