import { cashDrawerService } from "./cashDrawerService";

export class CashRegister {
  private static instance: CashRegister;
  private connectedDrawer: string | null = null;

  private constructor() {}

  static getInstance(): CashRegister {
    if (!CashRegister.instance) {
      CashRegister.instance = new CashRegister();
    }
    return CashRegister.instance;
  }

  async initialize(): Promise<boolean> {
    try {
      if (!cashDrawerService.isAvailable()) {
        console.warn("[CASH_REGISTER] Service not available");
        return false;
      }

      const connected = await cashDrawerService.discoverAndConnect();
      if (connected) {
        this.connectedDrawer = connected.deviceName;
        console.log("[CASH_REGISTER] Initialized:", this.connectedDrawer);
        return true;
      }
      return false;
    } catch (error) {
      console.error("[CASH_REGISTER] Initialization failed:", error);
      return false;
    }
  }

  async openDrawer(): Promise<boolean> {
    try {
      if (!this.connectedDrawer) {
        const initialized = await this.initialize();
        if (!initialized) return false;
      }

      return await cashDrawerService.openCashDrawer(this.connectedDrawer!);
    } catch (error) {
      console.error("[CASH_REGISTER] Open failed:", error);
      return false;
    }
  }

  isConnected(): boolean {
    return this.connectedDrawer !== null;
  }

  getConnectedDrawer(): string | null {
    return this.connectedDrawer;
  }
}

export const cashRegister = CashRegister.getInstance();