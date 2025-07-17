import { create } from 'zustand';
import { persist, devtools } from 'zustand/middleware';
import { CartItemData, CustomerData, MenuItemData } from '../interfaces';

interface ItemModal {
  menuItem: MenuItemData;
  mode: 'add' | 'edit';
  editingItemId?: number;
}

interface OrderState {
  // Cart state
  items: CartItemData[];
  customer: CustomerData;
  itemModal: ItemModal | null;
  
  // Actions
  addItem: (item: CartItemData) => void;
  updateItem: (item: CartItemData) => void;
  removeItem: (stagingOrderItemId: number) => void;
  clearCart: () => void;
  
  // Customer actions
  setCustomer: (customer: CustomerData) => void;
  clearCustomer: () => void;
  
  // Modal actions
  openItemModal: (menuItem: MenuItemData, mode: 'add' | 'edit', editingItemId?: number) => void;
  closeItemModal: () => void;
  
  // Computed values
  getTotalPrice: () => number;
  getTotalItems: () => number;
  getTax: () => number;
  getFinalTotal: () => number;
}

const createEmptyCustomer = (): CustomerData => ({
  phone_number: '',
  first_name: '',
  last_name: '',
});

export const useOrderStore = create<OrderState>()(
  devtools(
    persist(
      (set, get) => ({
      // Initial state
      items: [],
      customer: createEmptyCustomer(),
      itemModal: null,

      // Cart actions
      addItem: (item) => {
        set((state) => ({
          items: [...state.items, item]
        }));
      },

      updateItem: (updatedItem) => {
        set((state) => ({
          items: state.items.map(item => 
            item.stagingOrderItemId === updatedItem.stagingOrderItemId 
              ? updatedItem 
              : item
          )
        }));
      },

      removeItem: (stagingOrderItemId) => {
        set((state) => ({
          items: state.items.filter(item => item.stagingOrderItemId !== stagingOrderItemId)
        }));
      },

      clearCart: () => {
        set({
          items: [],
          customer: createEmptyCustomer(),
          itemModal: null,
        });
      },

      // Customer actions
      setCustomer: (customer) => {
        set({ customer });
      },

      clearCustomer: () => {
        set({ customer: createEmptyCustomer() });
      },

      // Modal actions
      openItemModal: (menuItem, mode, editingItemId) => {
        set({
          itemModal: { menuItem, mode, editingItemId }
        });
      },

      closeItemModal: () => {
        set({ itemModal: null });
      },

      // Computed values
      getTotalPrice: () => {
        const { items } = get();
        return items.reduce((total, item) => {
          const itemBasePrice = item.base_price;
          const componentsPrice = item.components.reduce(
            (sum, component) => sum + component.price * component.quantity,
            0
          );
          const totalItemPriceInCents = (itemBasePrice + componentsPrice) * item.quantity;
          return total + totalItemPriceInCents;
        }, 0) / 100; // Convert from cents to dollars
      },

      getTotalItems: () => {
        const { items } = get();
        return items.reduce((total, item) => total + item.quantity, 0);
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
          items: state.items,
          customer: state.customer,
        }),
      }
    ),
    {
      name: 'order-store',
    }
  )
);