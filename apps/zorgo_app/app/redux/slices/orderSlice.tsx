import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { Order } from "@zorgo/shared"; // Reference new interfaces globally
import { fetchOrderObjects, fetchSingleOrder } from "@/app/utils/asyncUtils";
import { RealtimeChannel } from "@supabase/supabase-js";
import { RootState } from "../store";
import { supabase } from "../../supabase/supabase";

// Module-level variable to store current subscription (not in Redux state)
let currentOrderSubscription: RealtimeChannel | null = null;
let isSubscriptionInProgress = false;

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
    { rejectWithValue, dispatch }
  ) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("orders")
        .update({ order_status: status })
        .eq("order_id", orderId);
      if (error) throw error;
      
      // If order is being marked as completed (status_id = 2), refresh past orders
      if (status === 2) {
        console.log(`Order ${orderId} completed, refreshing past orders`);
        dispatch(fetchPastOrdersThunk());
      }
      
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
    const { reconnectAttempts, subscriptionStatus } = state.orders;

    // Prevent multiple simultaneous reconnection attempts
    if (subscriptionStatus === "idle") {
      console.log("Reconnection already in progress, skipping");
      return;
    }

    const maxAttempts = 5;
    if (reconnectAttempts >= maxAttempts) {
      console.log(`Max reconnection attempts (${maxAttempts}) reached`);
      dispatch(setSubscriptionStatus("error"));
      dispatch(setSubscriptionError("Max reconnection attempts reached"));
      return;
    }

    // Set status to idle to prevent other reconnection attempts
    dispatch(setSubscriptionStatus("idle"));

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
    isSubscriptionInProgress = false; // Reset flag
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
    // Prevent multiple simultaneous subscription attempts
    if (isSubscriptionInProgress) {
      console.log("Subscription setup already in progress, skipping");
      return { success: false, reason: "already_in_progress" };
    }

    isSubscriptionInProgress = true;

    try {
      const state = getState() as RootState;
      const selected_location = state.restaurant.SelectedLocation?.location_id;
      const currentSession = state.session.currentSession;

      if (!selected_location) {
        throw new Error("No location selected for subscription");
      }

      // Check if user is properly authenticated
      if (!currentSession?.user?.id) {
        throw new Error("User not authenticated for subscription");
      }

      // Verify user has access to this location before subscribing
      const { data: locationAccess, error: locationError } = await supabase
        .from("locations")
        .select("location_id")
        .eq("location_id", selected_location)
        .eq("user_id", currentSession.user.id)
        .single();

      if (locationError || !locationAccess) {
        throw new Error(`User does not have access to location ${selected_location}: ${locationError?.message || 'No access'}`);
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
            schema: "staging",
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
            
            // More specific error message for RLS issues
            const errorMessage = status === "CHANNEL_ERROR" 
              ? "Subscription channel error - possibly RLS policy issue. Check user permissions for location access."
              : `Subscription ${status.toLowerCase()}`;
            dispatch(setSubscriptionError(errorMessage));
            
            // Let middleware handle reconnection - don't trigger it here
          } else if (status === "CLOSED") {
            console.warn("Subscription closed - this may indicate Realtime is not enabled or RLS policy failure");
            dispatch(setSubscriptionStatus("error"));
            dispatch(setSubscriptionError("Subscription closed - check Realtime configuration and user permissions"));
            // Don't auto-reconnect for CLOSED status as it indicates a configuration issue
          }
        });

      // Store the subscription reference in module variable
      currentOrderSubscription = orderSubscription;

      isSubscriptionInProgress = false; // Reset flag on success
      return { success: true };
    } catch (err: any) {
      console.error("Subscription setup error:", err);
      isSubscriptionInProgress = false; // Reset flag on error
      dispatch(setSubscriptionStatus("error"));
      dispatch(setSubscriptionError(err.message));
      // Don't auto-retry here - let middleware handle reconnection to prevent recursion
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
        order.order_status = action.payload.status_id;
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
          completedOrder.order_status = status;
          
          // If order is being marked as completed (status_id = 2), add to old orders
          if (status === 2) {
            // Add to beginning of old orders for immediate visibility
            state.oldOrders.unshift(completedOrder);
            // Keep old orders sorted by time placed (most recent first)
            state.oldOrders.sort(
              (a, b) =>
                new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime()
            );
          }
        }
      })
      .addCase(setOrderStatus.rejected, (state, action) => {
        console.error("Failed to update order status:", action.error.message);
        // Could also add user notification here if needed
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
