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
  key: "root", // top-level key in storage
  storage: AsyncStorage, // RN AsyncStorage
  blacklist: ["restaurant"], // alternatively, exclude slices you don't need to persist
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
