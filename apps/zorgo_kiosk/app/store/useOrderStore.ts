import { create } from 'zustand';
import { persist, devtools } from 'zustand/middleware';
import { MenuItem, Customer, OrderItem, Order } from '../interfaces';
import { supabase } from "../supabase/supabase"


// this modal should be used to add/edit/remove items from the cart
interface ItemModal {
  menuItem: MenuItem;
  mode: 'add' | 'edit' | 'remove';
  editingItemId?: number;
}

interface CartState {
  // Cart state
  order: Order;
  // Actions
  addItem: (item: OrderItem) => void;
  updateItem: (item: OrderItem) => void;
  removeItem: (item_id: number) => void;
  clearCart: () => void;
  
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
  customerId: 0,
  phone: '',
  email: '',
  firstName: '',
  lastName: '',
});

const createEmptyOrder = (): Order => ({
  customer: createEmptyCustomer(),
  locationId: 0,
  methodId: 0,
  typeId: 0,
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
            items: [...state.order.items, item]
          }
        }));
      },

      updateItem: (updatedItem: OrderItem) => {
        set((state) => ({
          order: {
            ...state.order,
            items: state.order.items.map(item => 
            item.itemId === updatedItem.itemId 
              ? updatedItem 
              : item
            )
          }
        }));
      },

      //remove item given its index in the items array of the order object
      removeItem: (index: number) => {
        set((state) => ({
          order: {  
            ...state.order,
            items: state.order.items.filter((item, i) => i !== index)
          }
        }));
      },

      clearCart: () => {
        set({
          order: createEmptyOrder(),
        });
      },

      fetchCustomerData: async (phone_number: number) => {
        try {
          const { data: existingCustomer, error: existingCustomerError } = await supabase
            .from('customers')
            .select('*')
            .eq('phone_number', phone_number)
            .single();

          if (existingCustomerError && existingCustomerError.code !== 'PGRST116') {
            console.error('Error fetching existing customer:', existingCustomerError);
            throw existingCustomerError;
          }

          if (existingCustomer) {
            return existingCustomer as Customer;
          }

          const emptyCustomer = createEmptyCustomer();
          const { data: newCustomer, error: newCustomerError } = await supabase
            .from('customers')
            .insert({
              phone_number: phone_number,
              first_name: emptyCustomer.firstName,
              last_name: emptyCustomer.lastName,
              email: emptyCustomer.email,
            })
            .select()
            .single();

          if (newCustomerError) {
            console.error('Error creating new customer:', newCustomerError);
            throw newCustomerError;
          }

          return newCustomer as Customer;
        } catch (error) {
          console.error('Error in fetchCustomerData:', error);
          throw error;
        }
      },

      setCustomer: (customer: Customer) => {
        set({ order: { ...get().order, customer } });
      },

      clearCustomer: () => {
        set({ order: { ...get().order, customer: createEmptyCustomer() } });
      },

      addCustomerName: async ( firstName: string, lastName: string) => {
        try{
          const { data, error } = await supabase
            .from('customers')
            .update({ first_name: firstName, last_name: lastName })
            .eq('customer_id', get().order.customer.customerId)
            .select()
            .single();

          if (error) {
            console.error('Error adding customer name:', error);
            throw error;
          }

          return data;
        } catch (error) {
          console.error('Error adding customer name:', error);
          throw error;
        }
      },


      // Computed values
      getTotalPrice: () => {
        const { order } = get();
        return order.items.reduce((total, item) => {
          const itemBasePrice = item.price;
          const componentsPrice = item.components.reduce(
            (sum, component) => sum + component.pricePerServing * component.servingsPerItem,
            0
          );
          const totalItemPriceInCents = (itemBasePrice + componentsPrice) * item.quantity;
          return total + totalItemPriceInCents;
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
        name: 'order-storage',
        partialize: (state) => ({
          order: state.order,
        }),
      }
    ),
    {
      name: 'order-store',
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

