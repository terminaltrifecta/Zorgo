import {
  setOldOrders,
  setNewOrders,
  addNewOrder,
} from "@/app/redux/slices/orderSlice";
import { Order } from "@/app/interfaces";
import { printImageThunk } from "@/app/redux/slices/printSlice";
import { playOrderNotification } from "@/app/utils/AudioPlayer";

const orderSortMiddleware = (store: any) => (next: any) => (action: any) => {
  const result = next(action);

  if (action.type === addNewOrder.type) {
    const newOrders = action.payload;
    const state = store.getState();
    const { selectedPrinter } = state.print;

    console.log("New order(s) received:", newOrders.length);
    console.log("Selected printer for auto-print:", selectedPrinter?.name || "None");

    // Play notification sound for new orders (async but don't wait)
    playOrderNotification().catch(error => 
      console.error("Error playing notification sound:", error)
    );

    // Only auto-print if we have a selected printer and the AutoPrintHandler is available
    if (selectedPrinter && newOrders.length > 0 && (window as any).addToPrintQueue) {
      console.log("Auto-printing enabled, processing orders...");
      
      // Handle each new order with staggered timing
      newOrders.forEach((newOrder: Order, index: number) => {
        console.log(`Queuing auto-print for order ${newOrder.order_id} (${index + 1}/${newOrders.length})`);
        
        // Stagger prints to avoid conflicts
        setTimeout(() => {
          (window as any).addToPrintQueue(newOrder);
        }, index * 2000); // 2 second delay between prints
      });
    } else {
      if (!selectedPrinter) {
        console.log("Auto-print skipped: No printer selected");
      } else if (!(window as any).addToPrintQueue) {
        console.log("Auto-print skipped: AutoPrintHandler not available");
      }
    }
  }

  return result;
};

export default orderSortMiddleware;
