import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchOrderObjects, fetchSingleOrder } from "@/app/utils/asyncUtils";
import { RealtimeChannel } from "@supabase/supabase-js";
import { RootState, store } from "../store";
import { supabase } from "@/app/supabase/supabase";
import { OrderedItem, Order, MenuItemData } from "../../interfaces";

interface SalesState {
  workingOrder: Order;
  orderPaid: boolean;
}

// Function to create a fresh empty order
const createEmptyOrder = (): Order => ({
  order_id: 0,
  items: [],
  time_placed: Date.now().toString(),
  time_requested: 0,
  order_status_id: 0,
  location_id: 0,
  customer: { customer_id: 0, name: "Aiden Alazo" },
});

const initialState: SalesState = {
  workingOrder: createEmptyOrder(),
  orderPaid: false,
};

//send order to supabase/print
export const sendOrder = createAsyncThunk(
  "sales/sendOrder",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = (getState() as RootState).sales;
      // Create a deep copy of working order to avoid reference issues
      const workingOrder = JSON.parse(JSON.stringify(state.workingOrder));

      //build workingOrder
      const { data, error } = await supabase
        .from("orders")
        .insert([workingOrder])
        .select();

      if (error) throw new Error(error.message);

      const orderId = data?.[0]?.order_id || 0;
      const status = data ? "success" : "failed";

      //print order ticket if successful
      if (status === "success") {
        // Printing logic could be added here or triggered via another action
        dispatch(clearWorkingOrder());
      }

      return { status, orderId };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  },
);

//create stripe payment intent
export const createPaymentIntent = createAsyncThunk(
  "sales/createPaymentIntent",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = (getState() as RootState).sales;
      const orderTotal = state.workingOrder.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      );

      const response = await fetch("/api/create-payment-intent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: orderTotal * 100, // convert to cents for Stripe
          order_id: state.workingOrder.order_id,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create payment intent");
      }

      const paymentData = await response.json();
      return paymentData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  },
);

//this can be used for rewards n shit
export const getCustomerData = createAsyncThunk(
  "sales/getCustomerData",
  async (customerId: number, { dispatch, rejectWithValue, getState }) => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("customer_id", customerId)
        .single();

      if (error) throw new Error(error.message);

      return data;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  },
);

const salesSlice = createSlice({
  name: "sales",
  initialState,
  reducers: {
    // item specific reducers ======
    // add OrderedItem object to workingOrder cart
    addItem: (state, action: PayloadAction<OrderedItem>) => {
      // Check if the item already exists in the cart by item_id
      const existingItemIndex = state.workingOrder.items.findIndex(
        (item) => item.item_id === action.payload.item_id,
      );

      if (existingItemIndex !== -1) {
        // If item exists, increase its quantity
        state.workingOrder.items[existingItemIndex].quantity +=
          action.payload.quantity;

        // Also merge any modifications that might be in the new item
        // This assumes we want to keep modifications from both instances
        const existingMods =
          state.workingOrder.items[existingItemIndex].modifications;
        const newMods = action.payload.modifications;

        // Simple approach: just add any new modifications that don't exist by id
        if (newMods && newMods.length > 0) {
          newMods.forEach((newMod) => {
            const modExists = existingMods.some(
              (existingMod) =>
                existingMod.modification_id === newMod.modification_id,
            );

            if (!modExists) {
              existingMods.push(newMod);
            }
          });
        }

        // If new item has comments and existing one doesn't, add those comments
        if (
          action.payload.comments &&
          !state.workingOrder.items[existingItemIndex].comments
        ) {
          state.workingOrder.items[existingItemIndex].comments =
            action.payload.comments;
        }
      } else {
        // If item doesn't exist, add it as a new item
        state.workingOrder.items.push(action.payload);
      }
    },

    // remove OrderedItem object to workingOrder cart
    removeItem: (state, action: PayloadAction<MenuItemData>) => {
      state.workingOrder.items = state.workingOrder.items.filter(
        (item) => item.ordered_item_id !== action.payload.ordered_item_id,
      );
    },

    // change quantity property of a given OrderedItem object within the cart
    changeItemQuantity: (
      state,
      action: PayloadAction<{ itemId: number; quantity: number }>,
    ) => {
      const { itemId, quantity } = action.payload;
      const itemIndex = state.workingOrder.items.findIndex(
        (item) => item.ordered_item_id === itemId,
      );

      if (itemIndex !== -1) {
        state.workingOrder.items[itemIndex].quantity = quantity;
      }
    },

    // set comments property of OrderedItem within the cart
    setItemComments: (
      state,
      action: PayloadAction<{ itemId: number; comments: string }>,
    ) => {
      const { itemId, comments } = action.payload;
      const itemIndex = state.workingOrder.items.findIndex(
        (item) => item.ordered_item_id === itemId,
      );

      if (itemIndex !== -1) {
        state.workingOrder.items[itemIndex].comments = comments;
      }
    },

    //entire order object reducers =======
    clearWorkingOrder: (state) => {
      state.workingOrder = createEmptyOrder();
      state.orderPaid = false;
    },

    setOrderName: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.name = action.payload;
    },

    //dispatch time.now
    setOrderTime: (state) => {
      state.workingOrder.time_placed = Date.now().toString();
    },

    setTimeRequested: (state, action: PayloadAction<number>) => {
      state.workingOrder.time_requested = action.payload;
    },

    //set to store.selectedLocation
    setLocation: (state, action: PayloadAction<number>) => {
      state.workingOrder.location_id = action.payload;
    },

    /*
    come up with a way to have a specific status id for tickets?
    people dont usually mark in person orders as complete
    they just give it out
    */
    setStatusId: (state, action: PayloadAction<number>) => {
      state.workingOrder.order_status_id = action.payload;
    },
  },
});

export const {
  addItem,
  removeItem,
  changeItemQuantity,
  setItemComments,
  clearWorkingOrder,
  setOrderName,
  setOrderTime,
  setTimeRequested,
  setLocation,
  setStatusId,
} = salesSlice.actions;

export default salesSlice.reducer;
