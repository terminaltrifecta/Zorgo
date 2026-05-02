import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import type {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManager as StarDeviceDiscoveryManagerSdk,
  StarPrinter,

} from "react-native-star-io10";

import { Printer as EpsonPrinter } from "react-native-esc-pos-printer"

import type { Charge, Order } from "../../../universal/interfaces";
import type { Receipt } from "../../../universal/schemas";
import type { PastSession } from "../CashStore";
import type { DeviceInfo } from "react-native-esc-pos-printer";




export interface DrawerTransaction {
  id: number;
  sessionId: number;
  amount: number;
  type: "deposit" | "withdrawal";
  note?: string;
  createdAt: string;
}

export interface DrawerReportData {
  session: PastSession;
  transactions: DrawerTransaction[];
  charges: Charge[];
}


// star sdk exports
export type {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarPrinter
};

// which ones in kitchen vs register
export interface PrinterAssignments {
  register: string[];
  kitchen: string[];
}


// which ones accept manual vs autoprint
export interface PrinterRouting {
  autoPrintPrinterIds: string[];
  manualPrintPrinterIds: string[];
}



// can be an order, or report
export interface PrintQueueItem {
  data: Order | DrawerReportData;
  source: "auto" | "manual";
  receiptType: "customer" | "kitchen" | "merchant";
}



// config thats shared between both star and epson
interface PrinterConfig {
  interfaceType: string;
  acceptsAutoPrint: boolean;
  acceptsManualPrint: boolean;
  roles: ("register" | "kitchen")[];

  connected: boolean;
  profile: {
    dpi: number;
    verticleScale: number; // how much to vertically strech the receipt image
    threshold: number
    effectDiffussion: boolean | null; // null if epson
    model?: string
  }
}

export type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;


export interface Printer {
  id: string;
  device: StarPrinter | EpsonPrinter;
  PrinterConfig: PrinterConfig;
}


export interface PrintState {
  printers: Printer[];
  discoveredPrinters: {
    star: StarPrinter[];
    epson: DeviceInfo[];
  };

  StarManager: StarDeviceDiscoveryManager | null;
  discoveryTimeoutHandle: ReturnType<typeof setTimeout> | null;


  status:
  | "uninitialized"
  | "initialized"
  | "discovering"
  | "discovered"
  | "connected"
  | "error"
  | "printing"
  error: string | null;

  // ref to receipt image
  receiptRef: RefObject<ViewShot> | null;
  // helper for determining if the receipt is ready or not
  receiptReady: boolean;

  // queue of objects to be printed
  printJobQueue: PrintQueueItem[];

  // current job being worked on
  currentJobId: number | null;
  isProcessing: boolean;

  // already printed order ids
  printedOrderIds: Set<number>;

  // selected interfaces
  selectedInterfaces: InterfaceType[];
  discoveryTimeout: number;

  drawerReportData: DrawerReportData | null;
  drawerReportRef: RefObject<ViewShot> | null;
  drawerReportReady: boolean;

  initialize: () => Promise<void>;
  processPrintQueue: () => Promise<void>;

  discoverStarPrinters: () => Promise<void>;

  discoverEpsonPrinters: () => Promise<void>;
  captureReceipt: () => Promise<string>;

  printReceipt: (
    printer: Printer,
  ) => Promise<void>;

  openRegister: () => Promise<void>;
  printDrawerReport: (data: DrawerReportData) => Promise<void>;
  printTest: (printerId?: string) => Promise<void>;


  getDiscoveredPrinters: () => Printer[];


  // find all kitchen or register printers
  getConnectedPrinters: () => Printer[];

  setReceiptReady: (ready: boolean) => void;
  setReceiptRef: (ref: RefObject<ViewShot>) => void;
  setOrderInQuestion: (order: Order) => void;

  scanAndroidBluetoothPrinters: () => Promise<void>;
  addBluetoothPrinterByAddress: (
    address: string,
    name?: string,
  ) => Promise<void>;
  connectPrinterById: (printerId: string) => Promise<void>;
  disconnectPrinterById: (printerId: string) => void;
  checkPrinterConnectivity: () => Promise<void>;

}
