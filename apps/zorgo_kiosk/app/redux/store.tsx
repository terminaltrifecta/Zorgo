// store.ts
import { configureStore, combineReducers, Middleware } from "@reduxjs/toolkit";
import { persistStore, persistReducer, PersistConfig } from "redux-persist";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useDispatch, useSelector } from "react-redux";
import orderSlice from "./slices/orderSlice";
import sessionSlice from "./slices/sessionSlice";
import restaurantSlice from "./slices/restaurantSlice";
import printSlice from "./slices/printSlice";
import salesSlice from "./slices/salesSlice";
import customerSlice from "./slices/customerSlice";

import sessionMiddleware from "./middleware/sessionMiddleware";
import orderSortMiddleware from "./middleware/orderSortMiddleware";
import { setStoreRef } from "../utils/storeUtils";

const rootReducer = combineReducers({
  orders: orderSlice,
  session: sessionSlice,
  restaurant: restaurantSlice,
  print: printSlice,
  sales: salesSlice,
  customer: customerSlice,
});

// Define RootState based on the rootReducer
// This helps break the circular dependency for RootState type definition
export type RootState = ReturnType<typeof rootReducer>;

// 2. Configure persist options
const persistConfig: PersistConfig<RootState> = {
  key: "kiosk-root",
  storage: AsyncStorage,
  version: 1, // Bump version to trigger migration
  // Migration to handle new stripeTerminal state
  migrate: (state: any) => {
    // If this is an old state without stripeTerminal, add it
    if (state && state.sales && !state.sales.stripeTerminal) {
      state.sales.stripeTerminal = {
        connectedReader: null,
        sdkInitialized: false,
        lastConnectionError: null,
        paymentIntentReady: false,
        currentPaymentIntent: null,
        connectionStage: "idle",
      };
    }
    return Promise.resolve(state);
  },
  // Exclude the printer discovery manager from persistence
  blacklist: ["print"],
};

// 3. Create a persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// 4. Create the store with the persisted reducer
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types for redux-persist
        ignoredActions: [
          "persist/PERSIST",
          "persist/REHYDRATE",
          "persist/PURGE",
          "session/initializeAuthListener/fulfilled",
          "print/setDiscoveryManager",
          "print/discoverPrinters/fulfilled",
        ],
        ignoredPaths: [
          "payload.subscription",
          "session.subscription",
          "print.discoveryManager",
        ],
      },
    }).concat(sessionMiddleware as Middleware<{}, RootState>),
  // (you can also disable serializableCheck for redux-persist actions if you hit warnings)
});

// Set store reference in storeUtils
setStoreRef(store);

// 5. Create the persistor
export const persistor = persistStore(store);

// 6. Export types + hooks
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

// Export default to fix expo-router issue
export default {
  store,
  persistor,
};
