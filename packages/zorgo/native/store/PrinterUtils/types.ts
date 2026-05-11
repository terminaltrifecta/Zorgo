import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";

import type { Charge, Order, Printer } from "../../../universal/interfaces";
import type { DiagnosticCommandType } from "../../../universal/diagnosticSchemas";
import type { Receipt } from "../../../universal/schemas";
import type { PastSession } from "../CashStore";

export type ReceiptProfileType = Receipt["type"];

export interface AddToPrintQueueOptions {
  receiptType?: ReceiptProfileType;
}

/*
types for the printer store
most of these are only used in printer files and i do not think
they should be in interfaces
*/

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

export interface AndroidBluetoothDevice {
  address: string;
  name: string;
  bondState?: number;
  type?: number;
}

export type InterfaceType = any;
export type StarDeviceDiscoveryManager = any;
export type StarPrinter = any;

export type PrinterProvider = "star" | "epson" | "unknown";

export interface PrinterConnectionInfo {
  provider: PrinterProvider;
  interfaceType?: InterfaceType;
  identifier: string;
  type?: string;
}

export type PrinterDevice = StarPrinter & {
  provider?: PrinterProvider;
  zorgoPrinterId?: string;
  connectionSettings?: {
    interfaceType?: InterfaceType;
    identifier?: string;
    type?: string;
  };
  information?: {
    model?: string;
    emulation?: string;
    detail?: any;
  };
};

export type EpsonPrinter = PrinterDevice & {
  provider: "epson";
  epsonDeviceInfo?: {
    target?: string;
    deviceName?: string;
    deviceType?: string;
    ipAddress?: string;
    macAddress?: string;
    bdAddress?: string;
  };
};

export interface ProviderPrinterEntry<TPrinter = PrinterDevice> {
  id: string;
  provider: PrinterProvider;
  printer: TPrinter;
  nativeId: string;
  interfaceType?: string;
  roles: PrinterRole[];
  acceptsAutoPrint: boolean;
  acceptsManualPrint: boolean;
  connected: boolean;
  profile: PrinterProfile;
  metadata: PrinterMetadata;
}

export interface PrinterCollections {
  star: ProviderPrinterEntry<PrinterDevice>[];
  epson: ProviderPrinterEntry<EpsonPrinter>[];
}

/** Passed into health telemetry for image-based print jobs (receipt, report, test). */
export type PrinterImagePrintJobKind =
  | "receipt_queue"
  | "receipt_manual"
  | "drawer_report"
  | "test_print"
  | "unknown";

export type PrinterPaperPreset = "58mm" | "80mm" | "104mm" | "custom";

export type PrinterRole = "register" | "kitchen";

export interface PrinterProfile {
  dpi: number;
  previewWidthPx: number;
  printableWidthMm: number;
  verticalScale: number;
  threshold: number;
  effectDiffusion: boolean;
  paperPreset: PrinterPaperPreset;
  model?: string;
  updatedAt: string;
}

export interface PrinterRecommendation {
  paperPreset: PrinterPaperPreset;
  printableWidthMm: number;
  previewWidthPx: number;
  dpi: number;
  verticalScale: number;
  threshold: number;
  effectDiffusion: boolean;
  effectiveImageWidthDots: number;
  reason: string;
}

export interface PrinterMetadata {
  printerId: string;
  model?: string;
  emulation?: string;
  detectedPaperWidth?: number;
  interfaceType?: string;
  connectionIdentifier?: string;
  connectionDetail?: Record<string, string | undefined>;
  firmwareCurrentVersion?: string;
  firmwareLatestVersion?: string;
  firmwareIsUpdatable?: boolean;
  lastStatus?: Record<string, boolean | number | string | undefined>;
  lastRefreshedAt?: string;
  recommendation?: PrinterRecommendation;
  lastError?: string;
}

export interface PrinterAssignments {
  register: string[];
  kitchen: string[];
}

export interface PrinterRouting {
  autoPrintPrinterIds: string[];
  manualPrintPrinterIds: string[];
}

/** JSON-safe; used to rebuild manual BT printers after app restart / update. */
export interface SavedBluetoothPrinter {
  address: string;
  displayName: string;
}

export type PrintJobSource = "auto" | "manual";

export interface PrintQueueItem {
  order: Order;
  source: PrintJobSource;
  receiptType?: ReceiptProfileType;
}

export interface DiagnosticPrintContext {
  diagnostic_run_id: string;
  diagnostic_command_id: string;
  device_id?: string;
  command_type?: DiagnosticCommandType;
}

export interface ImagePrintOptions {
  orderId?: number;
  diagnosticContext?: DiagnosticPrintContext | null;
}

export interface PrintState {
  printers: PrinterCollections;
  scannedBluetoothPrinters: AndroidBluetoothDevice[];
  connectedPrinterIds: string[];
  printerAssignments: PrinterAssignments;
  printerRouting: PrinterRouting;
  printerProfiles: Record<string, PrinterProfile>;
  printerMetadata: Record<string, PrinterMetadata>;
  manager: StarDeviceDiscoveryManager | null;
  discoveryTimeoutHandle: ReturnType<typeof setTimeout> | null;
  status:
  | "uninitialized"
  | "initialized"
  | "discovering"
  | "discovered"
  | "connected"
  | "error"
  | "printing"
  | "scanning_bluetooth";
  error: string | null;

  receiptRef: RefObject<ViewShot> | null;
  receiptReady: boolean;
  printJobQueue: PrintQueueItem[];
  orderInQuestion: Order | null;
  /** When set with a queued print, hidden receipt uses this profile's config from ReceiptStore. */
  receiptTypeInQuestion: ReceiptProfileType | null;
  currentJobId: number | null;
  isProcessing: boolean;
  printedOrderIds: Set<number>;

  selectedInterfaces: InterfaceType[];
  discoveryTimeout: number;
  savedBluetoothPrinters: SavedBluetoothPrinter[];

  drawerReportData: DrawerReportData | null;
  drawerReportRef: RefObject<ViewShot> | null;
  drawerReportReady: boolean;

  initialize: () => Promise<void>;
  processPrintQueue: () => Promise<void>;
  discoverStarPrinters: () => Promise<void>;
  discoverEpsonPrinters: () => Promise<void>;
  captureReceipt: () => Promise<string>;
  printReceipt: (
    role?: PrinterRole,
    printerIdOverride?: string,
  ) => Promise<void>;
  openRegister: () => Promise<void>;
  printDrawerReport: (data: DrawerReportData) => Promise<void>;
  printTest: (printerId?: string) => Promise<void>;

  getDiscoveredPrinters: () => Printer[];
  getAssignedPrinterIds: (role: PrinterRole) => string[];
  getPrintersForRole: (role: PrinterRole) => PrinterDevice[];
  getConnectedPrinters: () => PrinterDevice[];
  getPrinterProfile: (printerId: string) => PrinterProfile;
  getPrinterMetadata: (printerId: string) => PrinterMetadata | null;
  getPrinterRouting: () => PrinterRouting;
  getOrderInQuestion: () => Order | null;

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
  setPrinterRoutingEnabled: (
    key: keyof PrinterRouting,
    printerId: string,
    enabled: boolean,
  ) => void;
  togglePrinterRoleAssignment: (
    printer: PrinterDevice | string,
    role: PrinterRole,
  ) => void;
  setPrinterProfile: (
    printer: PrinterDevice | string,
    patch: Partial<PrinterProfile>,
  ) => void;
  setPrinterRolesForId: (printerId: string, roles: PrinterRole[]) => void;
  applyPrinterRecommendation: (printerId: string) => void;
  refreshPrinterMetadata: (printerId: string) => Promise<void>;
}
