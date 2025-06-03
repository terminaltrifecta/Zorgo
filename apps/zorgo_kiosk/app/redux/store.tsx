// store.ts
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer, PersistConfig } from "redux-persist";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useDispatch, useSelector } from "react-redux";
import orderSlice from "./slices/orderSlice";
import sessionSlice from "./slices/sessionSlice";
import restaurantSlice from "./slices/restaurantSlice";
import printSlice from "./slices/printSlice";
import salesSlice from "./slices/salesSlice";

import sessionMiddleware from "./middleware/sessionMiddleware";
import orderSortMiddleware from "./middleware/orderSortMiddleware";

const rootReducer = combineReducers({
  orders: orderSlice,
  session: sessionSlice,
  restaurant: restaurantSlice,
  print: printSlice,
  sales: salesSlice,
});

// 2. Configure persist options
const persistConfig: PersistConfig<ReturnType<typeof rootReducer>> = {
  key: "zorgo_kiosk_root", // Unique key for kiosk app
  storage: AsyncStorage,
  // Persist salesSlice (for the cart). restaurantSlice can be refetched.
  // Blacklist restaurant if its data is large and fetched on app start.
  // Or whitelist only sales: whitelist: ['sales'],
  blacklist: ['restaurant'], 
};

// 3. Create a persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// 4. Create the store with the persisted reducer
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types from redux-persist
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE', 'persist/PURGE', 'PAUSE', 'FLUSH', 'REGISTER'],
      },
    }),
  // (you can also disable serializableCheck for redux-persist actions if you hit warnings)
});

// 5. Create the persistor
export const persistor = persistStore(store);

// 6. Export types + hooks
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
