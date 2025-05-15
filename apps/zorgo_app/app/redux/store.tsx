import { configureStore } from "@reduxjs/toolkit";
import orderSlice from "./slices/orderSlice";
import sessioMiddleware from "./middleware/sessionMiddleware";
import sessionSlice from "./slices/sessionSlice";
import menuSlice from "./slices/restaurantSlice";
import printSlice from "./slices/printSlice";
import { TypedUseSelectorHook, useDispatch, useSelector } from "react-redux";
import orderSortMiddleware from "./middleware/orderSortMiddleware";

// Store configuration
export const store = configureStore({
  reducer: {
    orders: orderSlice,
    session: sessionSlice,
    restaurant: menuSlice,
    print: printSlice,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(sessioMiddleware, orderSortMiddleware),
});

// Export types for RootState and AppDispatch
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
