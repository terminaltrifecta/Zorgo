export interface DrawerTransaction {
  transactionId: string;
  timestamp: Date;
  type: "cash" | "split_cash";
  amount: number; // in cents
  orderId?: string;
}

export interface DrawerReport {
  openTime: Date;
  closeTime?: Date;
  openingCash: number; // in cents
  totalCashSales: number; // in cents
  totalTransactions: number;
  transactions: DrawerTransaction[];
  expectedClosingCash: number; // in cents
}

class DrawerReportGenerator {
  private static instance: DrawerReportGenerator;
  private currentSession: DrawerReport | null = null;

  private constructor() {}

  static getInstance(): DrawerReportGenerator {
    if (!DrawerReportGenerator.instance) {
      DrawerReportGenerator.instance = new DrawerReportGenerator();
    }
    return DrawerReportGenerator.instance;
  }

  startSession(openingCash: number = 10000): DrawerReport {
    this.currentSession = {
      openTime: new Date(),
      openingCash,
      totalCashSales: 0,
      totalTransactions: 0,
      transactions: [],
      expectedClosingCash: openingCash,
    };

    console.log("[DRAWER_REPORT] Session started with $", openingCash / 100);
    return this.currentSession;
  }

  addTransaction(transaction: Omit<DrawerTransaction, "timestamp">): void {
    if (!this.currentSession) {
      console.warn("[DRAWER_REPORT] No active session");
      return;
    }

    const fullTransaction: DrawerTransaction = {
      ...transaction,
      timestamp: new Date(),
    };

    this.currentSession.transactions.push(fullTransaction);
    this.currentSession.totalTransactions++;
    this.currentSession.totalCashSales += transaction.amount;
    this.currentSession.expectedClosingCash += transaction.amount;

    console.log("[DRAWER_REPORT] Transaction added:", fullTransaction);
  }

  getCurrentSession(): DrawerReport | null {
    return this.currentSession;
  }

  closeSession(): DrawerReport | null {
    if (!this.currentSession) {
      console.warn("[DRAWER_REPORT] No active session to close");
      return null;
    }

    this.currentSession.closeTime = new Date();
    const closedSession = { ...this.currentSession };
    this.currentSession = null;

    console.log("[DRAWER_REPORT] Session closed");
    return closedSession;
  }

  generateReport(): DrawerReport | null {
    return this.currentSession;
  }
}

export const drawerReportGenerator = DrawerReportGenerator.getInstance();