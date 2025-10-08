import {
  OrderedItemData,
  ComponentSelection,
  CartState,
} from "@/app/interfaces";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export const cartSlice = createSlice({
  name: "cart",
  initialState: {
    value: [] as OrderedItemData[],
    customer: {
      first_name: "Michael",
      last_name: "McGuffie",
      phone: "",
      email: "",
    },
  } as CartState,
  reducers: {
    addToCart: (state: CartState, { payload }) => {
      const existingItemIndex = state.value.findIndex(
        (cartItem: OrderedItemData) => {
          return (
            cartItem.item_name === payload.item_name &&
            cartItem.comments === payload.comments &&
            areComponentsEqual(cartItem.components, payload.components)
          );
        }
      );

      if (existingItemIndex !== -1) {
        // Item already exists in cart – increase its quantity
        const existingItem = state.value[existingItemIndex];
        if (existingItem) {
          existingItem.quantity += payload.quantity;
        }
      } else {
        // Add as new cart entry
        state.value.push(payload);
      }
    },
    removeFromCart: (state: CartState, { payload }) => {
      state.value = state.value.filter(
        (cartItem: OrderedItemData) =>
          !(
            cartItem.item_name === payload.item_name &&
            cartItem.comments === payload.comments &&
            areComponentsEqual(cartItem.components, payload.components)
          )
      );
    },
    setQuantity: (state: CartState, { payload }) => {
      const updatedQuantity = payload.quantity < 1 ? 1 : payload.quantity;

      state.value = state.value.map((cartItem: OrderedItemData) =>
        cartItem.item_name === payload.item_name &&
        cartItem.comments === payload.comments &&
        areComponentsEqual(cartItem.components, payload.components)
          ? { ...cartItem, quantity: updatedQuantity }
          : cartItem
      );
    },
    setInstructions: (state: CartState, { payload }) => {
      state.value = state.value.map((cartItem: OrderedItemData) =>
        cartItem.item_name === payload.item_name &&
        cartItem.comments === payload.oldComments &&
        areComponentsEqual(cartItem.components, payload.components)
          ? { ...cartItem, comments: payload.comments }
          : cartItem
      );
    },
    removeComponent: (
      state: CartState,
      { payload }: PayloadAction<{ itemIndex: number; componentIndex: number }>
    ) => {
      const { itemIndex, componentIndex } = payload;
      const targetItem = state.value[itemIndex];

      if (
        targetItem &&
        Array.isArray(targetItem.components) &&
        targetItem.components.length > componentIndex
      ) {
        const removedComponent = targetItem.components[componentIndex];

        if (removedComponent) {
          targetItem.components = targetItem.components.filter(
            (_, index) => index !== componentIndex
          );
          const centsToSubtract =
            removedComponent.upcharge_price ?? removedComponent.price ?? 0;
          targetItem.price = Math.max(0, targetItem.price - centsToSubtract);
        }
      }
    },
    setCustomer: (state: CartState, { payload }) => {
      state.customer = { ...state.customer, ...payload };
    },
  },
});

// Helper function to properly compare components
const areComponentsEqual = (
  compsA?: ComponentSelection[],
  compsB?: ComponentSelection[]
): boolean => {
  // Treat "no components" and empty arrays as equivalent
  if (!compsA?.length && !compsB?.length) return true;
  if (!compsA?.length || !compsB?.length) return false;

  if (compsA.length !== compsB.length) return false;

  // Sort by a stable key before comparison
  const sortedA = [...compsA].sort((a, b) => a.component_id - b.component_id);
  const sortedB = [...compsB].sort((a, b) => a.component_id - b.component_id);

  return sortedA.every((a, index) => {
    const b = sortedB[index];
    return (
      b &&
      a.component_id === b.component_id &&
      a.component_name === b.component_name &&
      a.quantity === b.quantity &&
      a.price === b.price &&
      a.upcharge_price === b.upcharge_price
    );
  });
};

export const {
  addToCart,
  removeFromCart,
  setQuantity,
  setInstructions,
  removeComponent,
  setCustomer,
} = cartSlice.actions;

export default cartSlice.reducer;
