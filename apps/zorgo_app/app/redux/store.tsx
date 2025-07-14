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
import receiptSlice from "./slices/receiptSlice";

import sessionMiddleware from "./middleware/sessionMiddleware";
import orderSortMiddleware from "./middleware/orderSortMiddleware";

const rootReducer = combineReducers({
  orders: orderSlice,
  session: sessionSlice,
  restaurant: restaurantSlice,
  print: printSlice,
  sales: salesSlice,
  receipt: receiptSlice,
});

// Define RootState based on the rootReducer
// This helps break the circular dependency for RootState type definition
export type RootState = ReturnType<typeof rootReducer>;

// 2. Configure persist options
const persistConfig: PersistConfig<RootState> = {
  key: "app-root", // top-level key in storage
  storage: AsyncStorage, // RN AsyncStorage
  blacklist: ["orders", "print"], // exclude orders and print slices from persistence
  // Transform to exclude sensitive data that's now handled by secure storage
  transforms: [
    {
      in: (state: any) => {
        // Remove sensitive data before persisting to AsyncStorage
        if (state.restaurant) {
          return {
            ...state,
            restaurant: {
              ...state.restaurant,
              SelectedLocation: null, // Handled by secure storage
            },
          };
        }
        return state;
      },
      out: (state: any) => state,
    },
  ],
};

// 3. Create a persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// 4. Create the store with the persisted reducer
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types for redux-persist and non-serializable values
        ignoredActions: [
          "persist/PERSIST",
          "persist/REHYDRATE",
          "persist/PURGE",
          "print/setDiscoveryManager",
        ],
        // Ignore these field paths in all actions
        ignoredActionsPaths: ["meta.arg", "payload.timestamp"],
        // Ignore these paths in the state
        ignoredPaths: ["print.discoveryManager"],
      },
    }).concat(
      sessionMiddleware as Middleware<{}, RootState>,
      orderSortMiddleware as Middleware<{}, RootState>
    ),
  // (you can also disable serializableCheck for redux-persist actions if you hit warnings)
});

// 5. Create the persistor
export const persistor = persistStore(store);

// 6. Export types + hooks
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
