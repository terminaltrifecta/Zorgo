import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchOrderObjects, fetchSingleOrder } from "@/app/utils/asyncUtils";
import { RealtimeChannel } from "@supabase/supabase-js";
import { RootState, store } from "../store";
import { supabase } from "@/app/supabase/supabase";
import { OrderedItem, Order } from "../../interfaces";

interface SalesState {
  workingOrder: Order;
  orderPaid: boolean;
}

const emptyOrder: Order = {
  order_id: 0,
  items: [],
  time_placed: Date.now().toString(),
  time_requested: 0,
  order_status_id: 0,
  location_id: 0,
  customer: { customer_id: 0, name: "Aiden Alazo" },
};

const initialState: SalesState = {
  workingOrder: emptyOrder,
  orderPaid: false,
};

//send order to supabase/print
export const sendOrder = createAsyncThunk(
  "sales/sendOrder",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = (getState() as RootState).sales;
      let workingOrder = [state.workingOrder];

      //build workingOrder
      //send to supabase/context
      //print

      return { status, orderId };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  },
);

//create stripe payment intent
export const createPaymentIntent = createAsyncThunk(
  "sales/sendOrder",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  },
);

//this can be used for rewards n shit
export const getCustomerData = createAsyncThunk(
  "sales/sendOrder",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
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
    addItem: (state, action: PayloadAction<any | null>) => {},
    // remove OrderedItem object to workingOrder cart
    removeItem: (state, action: PayloadAction<any | null>) => {},
    // change quantity property of a given OrderedItem object within the cart
    changeItemQuantity: (state, action: PayloadAction<any | null>) => {},
    // set comments property of OrderedItem within the cart
    setItemComments: (state, action: PayloadAction<any | null>) => {},

    //entire order object reducers =======
    clearWorkingOrder: (state, action: PayloadAction<any | null>) => {},

    setOrderName: (state, action: PayloadAction<any | null>) => {},

    //dispatch time.now
    setOrderTime: (state, action: PayloadAction<any | null>) => {},

    setTimeRequested: (state, action: PayloadAction<any | null>) => {},

    //set to store.selectedLocation
    setLocation: (state, action: PayloadAction<any | null>) => {},

    /*
    come up with a way to have a specific status id for tickets?
    people dont usually mark in person orders as complete
    they just give it out
    */
    setStatusId: (state, action: PayloadAction<any | null>) => {},
  },
});

export const {} = salesSlice.actions;

export default salesSlice.reducer;
