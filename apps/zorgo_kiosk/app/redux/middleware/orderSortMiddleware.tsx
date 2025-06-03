import {
  setOldOrders,
  setNewOrders,
  addNewOrder,
} from "@/app/redux/slices/orderSlice";
import { Order } from "@/app/interfaces";
import { printImageThunk } from "@/app/redux/slices/printSlice";
import { OrderReceipt } from "@/app/utils/ReceiptGen";
import { createRef } from "react";
import RootSiblings from "react-native-root-siblings";
import ViewShot from "react-native-view-shot";
import React from "react";
import { View } from "react-native";
import { InteractionManager } from "react-native";

const orderSortMiddleware = (store: any) => (next: any) => (action: any) => {
  // Let the original action run first
  const result = next(action);

  if (action.type === setOldOrders.type) {
    // grab the updated oldOrders array from state
    const allOld: Order[] = store.getState().orders.oldOrders;
    // split into two buckets
    const activeOrders = allOld.filter((o) => o.order_status_id === 1);
    const stillOld = allOld.filter((o) => o.order_status_id !== 1);
    // if any moved, re-dispatch to update both slices
    if (activeOrders.length) {
      store.dispatch(setNewOrders(activeOrders));
      store.dispatch(setOldOrders(stillOld));
    }
  }

  if (action.type === addNewOrder.type) {
    // Get the order that was just added
    const newOrder: Order = action.payload;

    // Check if there's a selected printer before attempting to print
    const { selectedPrinter } = store.getState().print;

    if (selectedPrinter) {
      // Create a reference for the ViewShot component
      const receiptRef = createRef<ViewShot>();

      // Create a sibling component to render the receipt offscreen
      const siblingContainer = new RootSiblings(
        (
          <View style={{ position: "absolute", opacity: 0, top: -9999 }}>
            <OrderReceipt ref={receiptRef} order={newOrder} />
          </View>
        ),
      );

      // Wait for UI to settle before capturing
      InteractionManager.runAfterInteractions(async () => {
        try {
          if (receiptRef.current?.capture) {
            const uri = await receiptRef.current.capture();

            if (uri) {
              // Dispatch the print action with the image URI
              store.dispatch(printImageThunk(uri));
            } else {
              console.error(
                "Failed to generate receipt image for automatic printing",
              );
            }
          } else {
            console.error("Receipt capture reference not available");
          }
        } catch (error) {
          console.error("Error during automatic order printing:", error);
        } finally {
          // Cleanup: destroy the sibling component
          siblingContainer.destroy();
        }
      });
    } else {
      console.log("No printer selected for automatic printing");
    }
  }

  return result;
};

export default orderSortMiddleware;
