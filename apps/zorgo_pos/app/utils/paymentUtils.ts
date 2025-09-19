// Payment system initialization and utilities
import { cashRegister } from "@/app/lib/cash_register";
import { drawerReportGenerator } from "./data_gen/drawer_report";

// Re-export core utilities for convenience
export {
  processCardPayment,
  getStripeTerminalStatus,
  validateSplitPayment,
  processRefund,
  formatCurrency,
  calculateChange,
  validatePaymentAmount
} from "./payment";

export { cashRegister } from "@/app/lib/cash_register";
export { drawerReportGenerator } from "./data_gen/drawer_report";

// Initialize payment system - called on app startup
export const initializePaymentSystem = async () => {
  try {
    console.log("[PAYMENT_SYSTEM] Initializing payment system...");

    const drawerInitialized = await cashRegister.initialize();
    if (drawerInitialized) {
      console.log("[PAYMENT_SYSTEM] Cash register initialized successfully");
    } else {
      console.warn("[PAYMENT_SYSTEM] Cash register initialization failed");
    }

    // Start drawer reporting session with default opening cash
    drawerReportGenerator.startSession(10000); // $100.00 opening cash
    console.log("[PAYMENT_SYSTEM] Drawer reporting session started");

    return { drawerInitialized };
  } catch (error) {
    console.error("[PAYMENT_SYSTEM] Initialization error:", error);
    return { drawerInitialized: false };
  }
};