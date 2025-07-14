import { createListenerMiddleware } from "@reduxjs/toolkit";

const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
  predicate: (action, currentState: any, previousState: any) => {
    const prev = previousState.sales?.orderPaid;
    const next = currentState.sales?.orderPaid;

    return prev !== true && next === true;
  },
  effect: async (action, listenerApi) => {
    // TODO: Add any action that should happen when order is complete
    console.log("Order completed!");
  },
});
