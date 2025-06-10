import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { Order } from "../../interfaces";
import { fetchOrderObjects, fetchSingleOrder } from "@/app/utils/asyncUtils";
import { RealtimeChannel } from "@supabase/supabase-js";
import { RootState } from "../store";
import { supabase } from "@/app/supabase/supabase";

interface OrderState {
  oldOrders: Order[];
  newOrders: Order[];
  customerPhone: string | null;
}

const initialState: OrderState = {
  oldOrders: [],
  newOrders: [],
  customerPhone: null,
};

export const fetchPastOrdersThunk = createAsyncThunk(
  "orders/fetchOrderObjects",
  async (_, { dispatch, getState }) => {
    try {
      const state = getState() as RootState;
      const selected_location = state.restaurant.SelectedLocation?.location_id;

      const orders = await fetchOrderObjects({
        status_id: 2,
        location_id: selected_location,
      });

      dispatch(setOldOrders(orders));
    } catch {
      console.error("Error fetching order IDs");
    }
  }
);

export const setOrderStatus = createAsyncThunk(
  "restaurant/setOrderStatus",
  async (
    { status, orderId }: { status: number; orderId: number },
    { rejectWithValue }
  ) => {
    try {
      const { data, error } = await supabase
        .from("orders")
        .update({ status_id: status })
        .eq("order_id", orderId);
      if (error) throw error;
      return { status, orderId };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const startSupabaseSubscriptionThunk = createAsyncThunk(
  "orders/startSupabaseSubscription",
  async (_, { dispatch, getState }) => {
    try {
      console.log("subscription started");
      const state = getState() as RootState;
      const selected_location = state.restaurant.SelectedLocation?.location_id;

      const orderSubscription: RealtimeChannel = supabase
        .channel("orders")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "orders",
            filter: `location_id=eq.${selected_location}`, //listens for new orders
          },
          async (payload) => {
            const newOrderId = payload.new.order_id;
            if (newOrderId) {
              const newOrder = await fetchSingleOrder(newOrderId);
              dispatch(addNewOrder(newOrder));
            }
          }
        )
        .subscribe();
    } catch (err) {
      console.error("Subscription error", err);
    }
  }
);

const orderSlice = createSlice({
  name: "orders",
  initialState,
  reducers: {
    addNewOrder: (state, action: PayloadAction<Order[]>) => {
      action.payload.forEach((newOrder) => {
        const exists = state.newOrders.some(
          (order) => order.order_id === newOrder.order_id
        );
        if (!exists) {
          state.newOrders.push(newOrder);
        }
      });
      state.newOrders.sort(
        (a, b) =>
          new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime()
      );
    },

    setOldOrders: (state, action: PayloadAction<Order[]>) => {
      state.oldOrders = action.payload.sort(
        (a, b) =>
          new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime()
      );
    },

    setNewOrders: (state, action: PayloadAction<Order[]>) => {
      state.newOrders = action.payload.sort(
        (a, b) =>
          new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime()
      );
    },

    updateOrderStatus: (
      state,
      action: PayloadAction<{ order_id: number; status_id: number }>
    ) => {
      const order = state.newOrders.find(
        (order) => order.order_id === action.payload.order_id
      );
      if (order) {
        order.order_status_id = action.payload.status_id;
      }
    },

    setCustomerPhone: (state, action: PayloadAction<string | null>) => {
      state.customerPhone = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(setOrderStatus.fulfilled, (state, action) => {
      const { orderId, status } = action.payload;
      const index = state.newOrders.findIndex(
        (order) => order.order_id === orderId
      );
      if (index !== -1) {
        const [completedOrder] = state.newOrders.splice(index, 1);
        completedOrder.order_status_id = status;
        state.oldOrders.push(completedOrder);
      }
    });
  },
});

export const { 
  addNewOrder, 
  setOldOrders, 
  updateOrderStatus, 
  setNewOrders,
  setCustomerPhone 
} = orderSlice.actions;

export default orderSlice.reducer;
