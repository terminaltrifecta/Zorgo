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
import { playOrderNotification } from "@/app/utils/AudioPlayer";

const orderSortMiddleware = (store: any) => (next: any) => (action: any) => {
  const result = next(action);

  if (action.type === addNewOrder.type) {
    const newOrders = action.payload;
    const { selectedPrinter } = store.getState().print;

    // Play notification sound for new orders (async but don't wait)
    playOrderNotification().catch(error => 
      console.error("Error playing notification sound:", error)
    );

    if (selectedPrinter) {
      // Handle each new order
      newOrders.forEach((newOrder: Order) => {
        const receiptRef = createRef<ViewShot>();
        const siblingContainer = new RootSiblings(
          (
            <View style={{ position: "absolute", opacity: 0, top: -9999 }}>
              <ViewShot ref={receiptRef}>
                <OrderReceipt order={newOrder} />
              </ViewShot>
            </View>
          )
        );

        InteractionManager.runAfterInteractions(async () => {
          try {
            if (receiptRef.current?.capture) {
              const uri = await receiptRef.current.capture();
              if (uri) {
                store.dispatch(printImageThunk(uri));
              }
            }
          } catch (error) {
            console.error("Error during automatic order printing:", error);
          } finally {
            siblingContainer.destroy();
          }
        });
      });
    }
  }

  return result;
};

export default orderSortMiddleware;
