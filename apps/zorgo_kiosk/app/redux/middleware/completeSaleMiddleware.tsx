import { createListenerMiddleware } from "@reduxjs/toolkit";
import { clearWorkingOrder } from "../slices/salesSlice";

const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
  predicate: (action, currentState: any, previousState: any) => {
    const prev = previousState.salesSlice.orderComplete;
    const next = currentState.salesSlice.orderComplete;

    return prev !== true && next === true;
  },
  effect: async (action, listenerApi) => {
    listenerApi.dispatch(clearWorkingOrder());
  },
});
