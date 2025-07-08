// store.ts
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer, PersistConfig } from "redux-persist";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useDispatch, useSelector } from "react-redux";
import orderSlice from "./slices/orderSlice";
import sessionSlice from "./slices/sessionSlice";
import restaurantSlice from "./slices/restaurantSlice";
import printSlice from "./slices/printSlice";

import sessionMiddleware from "./middleware/sessionMiddleware";
import orderSortMiddleware from "./middleware/orderSortMiddleware";

const rootReducer = combineReducers({
  orders: orderSlice,
  session: sessionSlice,
  restaurant: restaurantSlice,
  print: printSlice,
});

// 2. Configure persist options
const persistConfig: PersistConfig<ReturnType<typeof rootReducer>> = {
  key: "root", // top-level key in storage
  storage: AsyncStorage, // RN AsyncStorage
  blacklist: ["orders"], // exclude orders slice from persistence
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
        if (state.print) {
          return {
            ...state,
            print: {
              ...state.print,
              selectedPrinter: null, // Handled by secure storage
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
  middleware: (getDefault) =>
    getDefault().concat(sessionMiddleware, orderSortMiddleware),
  // (you can also disable serializableCheck for redux-persist actions if you hit warnings)
});

// 5. Create the persistor
export const persistor = persistStore(store);

// 6. Export types + hooks
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
