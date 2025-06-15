import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { Order } from "../../interfaces";
import { fetchOrderObjects, fetchSingleOrder } from "@/app/utils/asyncUtils";
import { RealtimeChannel } from "@supabase/supabase-js";
import { RootState } from "../store";
import { supabase } from "@/app/supabase/supabase";

// Module-level variable to store current subscription (not in Redux state)
let currentOrderSubscription: RealtimeChannel | null = null;

interface OrderState {
  oldOrders: Order[];
  newOrders: Order[];
  subscriptionStatus: "idle" | "connected" | "error";
  subscriptionError: string | null;
  reconnectAttempts: number;
}

const initialState: OrderState = {
  oldOrders: [],
  newOrders: [],
  subscriptionStatus: "idle",
  subscriptionError: null,
  reconnectAttempts: 0,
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
    } catch (error) {
      console.error("Error fetching past orders:", error);
    }
  }
);

// Fetch current/active orders (status_id = 1)
export const fetchCurrentOrdersThunk = createAsyncThunk(
  "orders/fetchCurrentOrders",
  async (_, { dispatch, getState }) => {
    try {
      const state = getState() as RootState;
      const selected_location = state.restaurant.SelectedLocation?.location_id;

      if (!selected_location) {
        throw new Error("No location selected");
      }

      console.log(`Fetching current orders for location: ${selected_location}`);

      const orders = await fetchOrderObjects({
        status_id: 1, // Active orders
        location_id: selected_location,
      });

      console.log(`Found ${orders.length} current orders`);
      dispatch(setNewOrders(orders));
      return orders;
    } catch (error) {
      console.error("Error fetching current orders:", error);
      throw error;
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

// Auto-reconnect thunk (attempts reconnection with backoff)
export const attemptReconnectThunk = createAsyncThunk(
  "orders/attemptReconnect",
  async (_, { dispatch, getState }) => {
    const state = getState() as RootState;
    const { reconnectAttempts } = state.orders;

    const maxAttempts = 5; // Increase max attempts
    if (reconnectAttempts >= maxAttempts) {
      console.log(`Max reconnection attempts (${maxAttempts}) reached`);
      dispatch(setSubscriptionStatus("error"));
      dispatch(setSubscriptionError("Max reconnection attempts reached"));
      return;
    }

    // Clean up existing subscription before attempting reconnect
    if (currentOrderSubscription) {
      console.log("Cleaning up existing subscription before reconnect");
      await currentOrderSubscription.unsubscribe();
      currentOrderSubscription = null;
    }

    const delayMs = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000); // Exponential backoff, max 30s
    console.log(
      `Attempting reconnection in ${delayMs}ms (attempt ${reconnectAttempts + 1}/${maxAttempts})`
    );

    // Increment attempts before attempting
    dispatch(incrementReconnectAttempts());

    setTimeout(() => {
      dispatch(startSupabaseSubscriptionThunk());
    }, delayMs);
  }
);

// Add cleanup subscription thunk
export const cleanupSubscriptionThunk = createAsyncThunk(
  "orders/cleanupSubscription",
  async (_, { dispatch }) => {
    if (currentOrderSubscription) {
      console.log("Cleaning up order subscription");
      await currentOrderSubscription.unsubscribe();
      currentOrderSubscription = null;
      dispatch(setSubscriptionStatus("idle"));
    }
  }
);

// Improved subscription thunk with better error handling
export const startSupabaseSubscriptionThunk = createAsyncThunk(
  "orders/startSupabaseSubscription",
  async (_, { dispatch, getState }) => {
    try {
      const state = getState() as RootState;
      const selected_location = state.restaurant.SelectedLocation?.location_id;

      if (!selected_location) {
        throw new Error("No location selected for subscription");
      }

      // Clean up existing subscription first
      if (currentOrderSubscription) {
        console.log("Cleaning up existing subscription");
        await currentOrderSubscription.unsubscribe();
        currentOrderSubscription = null;
      }

      console.log(
        `Starting Supabase subscription for location: ${selected_location}`
      );

      const orderSubscription: RealtimeChannel = supabase
        .channel(`orders-${selected_location}-${Date.now()}`) // Add timestamp to ensure unique channels
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "orders",
            filter: `location_id=eq.${selected_location}`,
          },
          async (payload) => {
            console.log("New order received:", payload.new.order_id);
            const newOrderId = payload.new.order_id;
            if (newOrderId) {
              try {
                const newOrder = await fetchSingleOrder(newOrderId);
                if (newOrder.length > 0) {
                  dispatch(addNewOrder(newOrder));
                  console.log(`Added new order ${newOrderId} to state`);
                }
              } catch (error) {
                console.error(`Error fetching new order ${newOrderId}:`, error);
              }
            }
          }
        )
        .subscribe((status) => {
          console.log("Subscription status:", status);
          if (status === "SUBSCRIBED") {
            dispatch(setSubscriptionStatus("connected"));
            dispatch(clearSubscriptionError());
            dispatch(resetReconnectAttempts());
            console.log("Order subscription established successfully");
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("Subscription error/timeout:", status);
            dispatch(setSubscriptionStatus("error"));
            dispatch(setSubscriptionError(`Subscription ${status.toLowerCase()}`));
            // Don't immediately reconnect, let middleware handle it
            setTimeout(() => {
              dispatch(attemptReconnectThunk());
            }, 1000); // Small delay before reconnect
          } else if (status === "CLOSED") {
            console.warn("Subscription closed - this may indicate Realtime is not enabled");
            dispatch(setSubscriptionStatus("error"));
            dispatch(setSubscriptionError("Subscription closed - check Realtime configuration"));
            // Don't auto-reconnect for CLOSED status as it indicates a configuration issue
          }
        });

      // Store the subscription reference in module variable
      currentOrderSubscription = orderSubscription;

      return { success: true };
    } catch (err: any) {
      console.error("Subscription setup error:", err);
      dispatch(setSubscriptionStatus("error"));
      dispatch(setSubscriptionError(err.message));
      // Auto-retry on setup errors
      setTimeout(() => {
        dispatch(attemptReconnectThunk());
      }, 2000);
      throw err;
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

    setSubscriptionStatus: (
      state,
      action: PayloadAction<"idle" | "connected" | "error">
    ) => {
      state.subscriptionStatus = action.payload;
    },

    setSubscriptionError: (state, action: PayloadAction<string | null>) => {
      state.subscriptionError = action.payload;
    },

    clearSubscriptionError: (state) => {
      state.subscriptionError = null;
    },

    incrementReconnectAttempts: (state) => {
      state.reconnectAttempts += 1;
    },

    resetReconnectAttempts: (state) => {
      state.reconnectAttempts = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(setOrderStatus.fulfilled, (state, action) => {
        const { orderId, status } = action.payload;
        const index = state.newOrders.findIndex(
          (order) => order.order_id === orderId
        );
        if (index !== -1) {
          const [completedOrder] = state.newOrders.splice(index, 1);
          completedOrder.order_status_id = status;
          state.oldOrders.push(completedOrder);
        }
      })
      .addCase(fetchCurrentOrdersThunk.rejected, (state, action) => {
        console.error("Failed to fetch current orders:", action.error.message);
      })
      .addCase(startSupabaseSubscriptionThunk.pending, (state) => {
        state.subscriptionStatus = "idle";
        state.subscriptionError = null;
      })
      .addCase(startSupabaseSubscriptionThunk.fulfilled, (state) => {
        // Status will be set by the subscription callback
      })
      .addCase(startSupabaseSubscriptionThunk.rejected, (state, action) => {
        state.subscriptionStatus = "error";
        state.subscriptionError = action.error.message || "Subscription failed";
      })
      .addCase(attemptReconnectThunk.fulfilled, (state) => {
        // Reconnect attempt initiated
      })
      .addCase(cleanupSubscriptionThunk.fulfilled, (state) => {
        state.subscriptionStatus = "idle";
      });
  },
});

export const {
  addNewOrder,
  setOldOrders,
  updateOrderStatus,
  setNewOrders,
  setSubscriptionStatus,
  setSubscriptionError,
  clearSubscriptionError,
  resetReconnectAttempts,
  incrementReconnectAttempts,
} = orderSlice.actions;

export default orderSlice.reducer;
