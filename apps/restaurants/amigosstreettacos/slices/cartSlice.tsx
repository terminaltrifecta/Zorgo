import { OrderedItemData, ModificationData, CartState } from "@/app/interfaces";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export const cartSlice = createSlice({
  name: "cart",
  initialState: {
    value: [] as OrderedItemData[],
  } as CartState,
  reducers: {
    addToCart: (state: CartState, { payload }) => {
      const existingItemIndex = state.value.findIndex(
        (cartItem: OrderedItemData) => {
          return (
            cartItem.item_name === payload.item_name &&
            cartItem.comments === payload.comments &&
            areModificationsEqual(cartItem.modifications, payload.modifications)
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
            areModificationsEqual(cartItem.modifications, payload.modifications)
          )
      );
    },
    setQuantity: (state: CartState, { payload }) => {
      const updatedQuantity = payload.quantity < 1 ? 1 : payload.quantity;

      state.value = state.value.map((cartItem: OrderedItemData) =>
        cartItem.item_name === payload.item_name &&
        cartItem.comments === payload.comments &&
        areModificationsEqual(cartItem.modifications, payload.modifications)
          ? { ...cartItem, quantity: updatedQuantity }
          : cartItem
      );
    },
    setInstructions: (state: CartState, { payload }) => {
      state.value = state.value.map((cartItem: OrderedItemData) =>
        cartItem.item_name === payload.item_name &&
        cartItem.comments === payload.oldComments &&
        areModificationsEqual(cartItem.modifications, payload.modifications)
          ? { ...cartItem, comments: payload.comments }
          : cartItem
      );
    },
    removeModification: (
      state: CartState,
      {
        payload,
      }: PayloadAction<{ itemIndex: number; modificationIndex: number }>
    ) => {
      const { itemIndex, modificationIndex } = payload;
      const targetItem = state.value[itemIndex];

      if (
        targetItem &&
        Array.isArray(targetItem.modifications) &&
        targetItem.modifications.length > modificationIndex
      ) {
        const removedModification = targetItem.modifications[modificationIndex];

        if (removedModification) {
          targetItem.modifications = targetItem.modifications.filter(
            (_, index) => index !== modificationIndex
          );
          targetItem.price = Math.max(
            0,
            targetItem.price - removedModification.price / 100
          );
        }
      }
    },
  },
});

// Helper function to properly compare modifications
const areModificationsEqual = (
  modsA?: ModificationData[],
  modsB?: ModificationData[]
): boolean => {
  // Treat "no modifications" and empty arrays as equivalent
  if (!modsA?.length && !modsB?.length) return true;
  if (!modsA?.length || !modsB?.length) return false;

  if (modsA.length !== modsB.length) return false;

  // Sort by a stable key before comparison
  const sortedA = [...modsA].sort(
    (a, b) => a.modification_id - b.modification_id
  );
  const sortedB = [...modsB].sort(
    (a, b) => a.modification_id - b.modification_id
  );

  return sortedA.every((a, index) => {
    const b = sortedB[index];
    return (
      b &&
      a.modification_id === b.modification_id &&
      a.modification === b.modification &&
      a.category_id === b.category_id &&
      a.item_id === b.item_id
    );
  });
};

export const {
  addToCart,
  removeFromCart,
  setQuantity,
  setInstructions,
  removeModification,
} = cartSlice.actions;

export default cartSlice.reducer;
