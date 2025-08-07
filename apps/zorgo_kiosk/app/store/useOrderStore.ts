import { create } from "zustand";
import { persist, devtools, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MenuItem, Customer, OrderItem, Order } from "../interfaces";
import { supabase } from "../supabase/supabase";

// this modal should be used to add/edit/remove items from the cart
interface ItemModal {
  menuItem: MenuItem;
  mode: "add" | "edit" | "remove";
  editingItemId?: number;
}

interface CartState {
  // Cart state
  order: Order;
  // Actions
  addItem: (item: OrderItem) => void;
  updateItem: (item: OrderItem) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;

  // Order management actions
  setOrderType: (type_id: number) => void;
  syncWithAppStore: () => void;

  // Customer actions
  fetchCustomerData: (phone_number: number) => Promise<Customer | null>;
  setCustomer: (customer: Customer) => void;
  clearCustomer: () => void;

  // Computed values
  getTotalPrice: () => number;
  getTotalItems: () => number;
  getTax: () => number;
  getFinalTotal: () => number;
}

const createEmptyCustomer = (): Customer => ({
  customer_id: 0,
  phone: "",
  email: "",
  first_name: "",
  last_name: "",
});

const createEmptyOrder = (): Order => ({
  customer: createEmptyCustomer(),
  location_id: 0,
  method_id: 1, // 1 for kiosk (this never changes)
  type_id: 0,
  items: [],
});

export const useOrderStore = create<CartState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        order: createEmptyOrder(),

        // Cart actions
        addItem: (item: OrderItem) => {
          set((state) => ({
            order: {
              ...state.order,
              items: [...state.order.items, item],
            },
          }));
        },

        updateItem: (updatedItem: OrderItem) => {
          set((state) => ({
            order: {
              ...state.order,
              items: state.order.items.map((item) =>
                item.cart_item_id === updatedItem.cart_item_id
                  ? updatedItem
                  : item
              ),
            },
          }));
        },

        //remove item given its item's ID
        removeItem: (cartItemId: string) => {
          set((state) => ({
            order: {
              ...state.order,
              items: state.order.items.filter(
                (item) => item.cart_item_id !== cartItemId
              ),
            },
          }));
        },

        clearCart: () => {
          const currentOrder = get().order;
          set({
            order: {
              customer: createEmptyCustomer(),
              location_id: currentOrder.location_id, // Preserve location for kiosk
              method_id: 1, // Always 1 for kiosk
              type_id: 0, // Reset so each customer can choose dine in/carry out
              items: [],
            },
          });
        },

        // Order management actions
        setOrderType: (type_id: number) => {
          console.log(`[ORDER_STORE] Setting order type from ${get().order.type_id} to ${type_id}`);
          set((state) => ({
            order: {
              ...state.order,
              type_id,
            },
          }));
          console.log(`[ORDER_STORE] Order type updated to ${type_id}`);
        },

        syncWithAppStore: () => {
          // Import useAppStore dynamically to avoid circular dependency
          const { useAppStore } = require("./useAppStore");
          const { selectedLocation } = useAppStore.getState();

          set((state) => ({
            order: {
              ...state.order,
              location_id: selectedLocation?.location_id || 0,
              method_id: 1, // Always 1 for kiosks
            },
          }));
        },

        fetchCustomerData: async (phone_number: number) => {
          try {
            console.log(
              "[ORDER_STORE] Fetching customer data for phone:",
              phone_number
            );

            const { data: existingCustomer, error: existingCustomerError } =
              await supabase
                .from("customers")
                .select("*")
                .eq("phone_number", phone_number)
                .single();

            if (
              existingCustomerError &&
              existingCustomerError.code !== "PGRST116"
            ) {
              console.error(
                "Error fetching existing customer:",
                existingCustomerError
              );
              throw existingCustomerError;
            }

            if (existingCustomer) {
              console.log(
                "[ORDER_STORE] Found existing customer:",
                existingCustomer
              );

              // Map database fields to Customer interface
              const customer: Customer = {
                customer_id: existingCustomer.customer_id,
                first_name: existingCustomer.first_name || "",
                last_name: existingCustomer.last_name || "",
                phone: existingCustomer.phone_number?.toString() || "",
                email: existingCustomer.email || "",
              };

              console.log("[ORDER_STORE] Mapped customer:", customer);
              return customer;
            }

            console.log(
              "[ORDER_STORE] No existing customer found, creating new one"
            );

            const emptyCustomer = createEmptyCustomer();
            const { data: newCustomer, error: newCustomerError } =
              await supabase
                .from("customers")
                .insert({
                  phone_number: phone_number,
                  first_name: emptyCustomer.first_name,
                  last_name: emptyCustomer.last_name,
                  email: emptyCustomer.email,
                })
                .select()
                .single();

            if (newCustomerError) {
              console.error("Error creating new customer:", newCustomerError);
              throw newCustomerError;
            }

            console.log("[ORDER_STORE] Created new customer:", newCustomer);

            // Map database fields to Customer interface for new customer too
            const customer: Customer = {
              customer_id: newCustomer.customer_id,
              first_name: newCustomer.first_name || "",
              last_name: newCustomer.last_name || "",
              phone: newCustomer.phone_number?.toString() || "",
              email: newCustomer.email || "",
            };

            return customer;
          } catch (error) {
            console.error("Error in fetchCustomerData:", error);
            throw error;
          }
        },

        setCustomer: (customer: Customer) => {
          set({ order: { ...get().order, customer } });
        },

        clearCustomer: () => {
          set({ order: { ...get().order, customer: createEmptyCustomer() } });
        },

        addCustomerName: async (firstName: string, lastName: string) => {
          try {
            const { data, error } = await supabase
              .from("customers")
              .update({ first_name: firstName, last_name: lastName })
              .eq("customer_id", get().order.customer.customer_id)
              .select()
              .single();

            if (error) {
              console.error("Error adding customer name:", error);
              throw error;
            }

            return data;
          } catch (error) {
            console.error("Error adding customer name:", error);
            throw error;
          }
        },

        // Computed values
        getTotalPrice: () => {
          const { order } = get();
          return order.items.reduce((total, item) => {
            // Use calculatedSubtotal if available (from optimized pricing), otherwise fall back to old calculation
            if (item.calculatedSubtotal !== undefined) {
              return total + item.calculatedSubtotal;
            }

            // Fallback calculation for items without calculatedSubtotal
            const itemBasePriceInDollars = item.price; // Already in dollars
            const componentsPrice = item.components.reduce(
              (sum, component) =>
                sum +
                (component.price_per_serving / 100) *
                  component.servings_per_item, // Convert cents to dollars
              0
            );
            const totalItemPriceInDollars =
              (itemBasePriceInDollars + componentsPrice) * item.quantity;
            return total + totalItemPriceInDollars;
          }, 0);
        },

        getTotalItems: () => {
          const { order } = get();
          return order.items.reduce((total, item) => total + item.quantity, 0);
        },

        getTax: () => {
          const { getTotalPrice } = get();
          return getTotalPrice() * 0.06; // 6% tax
        },

        getFinalTotal: () => {
          const { getTotalPrice, getTax } = get();
          return getTotalPrice() + getTax();
        },
      }),
      {
        name: "order-storage",
        storage: createJSONStorage(() => AsyncStorage),
        partialize: (state) => ({
          order: state.order,
        }),
      }
    ),
    {
      name: "order-store",
    }
  )
);

/*
## sketched functions for order store


payOrder(OrderObject) {
  // 1. send OrderObject to zorgo api to get payment intent
  // 2. confirm payment intent with client secret
  // 3. recieve charge
  // 4. confirm charge with payment details as necessary
  // 5. return charge status (error success etc)
  // 6. clear cart, reset UI
}



*/
