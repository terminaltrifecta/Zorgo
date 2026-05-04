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
import type { DeviceInfo, PrintersDiscovery } from "react-native-esc-pos-printer";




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
  interfaceType: "LAN" | "BT" | "USB";
  acceptsAutoPrint: boolean;
  acceptsManualPrint: boolean;
  roles: {
    register: boolean;
    kitchen: boolean;
  }

  connected: boolean;
  profile: {
    dpi: number;
    verticleScale: number; // how much to vertically strech the receipt image
    threshold: number
    effectDiffussion: boolean | null; // null if epson
    model?: string
  }
}



export interface Printer {
  id: string;
  name: string;
  device: unknown; // StarPrinter | DeviceInfo, object on which we print
  provider: "star" | "epson";
  PrinterConfig: PrinterConfig;
}

