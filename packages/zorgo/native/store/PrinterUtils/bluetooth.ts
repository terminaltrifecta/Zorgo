import { NativeModules } from "react-native";

import { Platform } from "react-native";
import type {
  AndroidBluetoothDevice,
  InterfaceType,
  PrinterDevice,
  PrintState,
  SavedBluetoothPrinter,
  StarPrinter,
} from "./types";
import { createPrinterRecommendation, getDefaultProfile } from "./profiles";
import {
  derivePrinterCompatState,
  findPrinterEntry,
  getCompositePrinterId,
} from "./routing";
import { getInterfaceTypeEnum } from "./starConnection";


/**
 * @function AndroidBluetoothPrinterModule
 * @description For scanning and pairing with Bluetooth devices native on a Zorgo app.
 */
export const AndroidBluetoothPrinterModule =
  NativeModules.AndroidBluetoothPrinterModule as
  | {
    scanDevices: (options?: {
      timeoutMs?: number;
      includePaired?: boolean;
    }) => Promise<AndroidBluetoothDevice[]>;
    pairDevice: (address: string) => Promise<"bonded" | "already_bonded">;
    getPairedDevices: () => Promise<AndroidBluetoothDevice[]>;
  }
  | undefined;

export function rebuildDiscoveredFromSavedBluetooth(
  saved: SavedBluetoothPrinter[] | undefined,
  bluetoothInterfaceType?: InterfaceType,
): StarPrinter[] {
  if (!saved?.length || !bluetoothInterfaceType) return [];
  return saved.map(
    (s) =>
      ({
        connectionSettings: {
          interfaceType: bluetoothInterfaceType,
          identifier: s.address,
          type: "Bluetooth",
        },
        information: { model: s.displayName },
      }) as StarPrinter,
  );
}


export function normalizeSavedBluetooth(raw: unknown): SavedBluetoothPrinter[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedBluetoothPrinter[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const address = (item as { address?: string }).address;
    if (typeof address !== "string" || !address.trim()) continue;
    const displayName =
      typeof (item as { displayName?: string }).displayName === "string"
        ? (item as { displayName: string }).displayName
        : "Bluetooth Printer";
    out.push({ address, displayName });
  }
  return out;
}

type SetPrintState = (partial: Partial<PrintState>) => void;

export async function scanAndroidBluetoothPrintersAction(
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  if (Platform.OS !== "android") {
    throw new Error("Android bluetooth scan is only available on Android");
  }
  if (!AndroidBluetoothPrinterModule?.scanDevices) {
    throw new Error("Android Bluetooth scanner module unavailable");
  }
  set({ status: "scanning_bluetooth", error: null });
  const devices = await AndroidBluetoothPrinterModule.scanDevices({
    timeoutMs: get().discoveryTimeout,
    includePaired: true,
  });
  set({
    scannedBluetoothPrinters: devices || [],
    status:
      get().printers.star.length > 0 || get().printers.epson.length > 0
        ? "discovered"
        : "initialized",
  });
}

export async function addBluetoothPrinterByAddressAction(
  get: () => PrintState,
  set: SetPrintState,
  address: string,
  name?: string,
): Promise<void> {
  const bluetoothInterfaceType = getInterfaceTypeEnum()?.Bluetooth;
  if (!address || !bluetoothInterfaceType) return;
  if (
    Platform.OS === "android" &&
    AndroidBluetoothPrinterModule?.pairDevice
  ) {
    await AndroidBluetoothPrinterModule.pairDevice(address);
  }
  const printerId = getCompositePrinterId("star", address);
  if (findPrinterEntry(get().printers, printerId)) return;
  const printer = {
    provider: "star",
    zorgoPrinterId: printerId,
    connectionSettings: {
      interfaceType: bluetoothInterfaceType,
      identifier: address,
      type: "Bluetooth",
    },
    information: { model: name || "Bluetooth Printer" },
  };
  const profile = get().printerProfiles[printerId] || getDefaultProfile(printer);
  const metadata = {
    ...(get().printerMetadata[printerId] || { printerId }),
    printerId,
    model: String(name || "Bluetooth Printer"),
    interfaceType: "Bluetooth",
    connectionIdentifier: address,
    recommendation: createPrinterRecommendation(
      printer,
      profile,
      get().printerMetadata[printerId],
    ),
  };
  const displayName = name || "Bluetooth Printer";
  const prevSaved = get().savedBluetoothPrinters;
  const savedBluetoothPrinters = prevSaved.some((p) => p.address === address)
    ? prevSaved
    : [...prevSaved, { address, displayName }];
  const printers = {
    ...get().printers,
    star: [
      ...get().printers.star.filter((entry) => entry.id !== printerId),
      {
        id: printerId,
        provider: "star" as const,
        printer: printer as PrinterDevice,
        nativeId: address,
        interfaceType: "Bluetooth",
        roles: [],
        acceptsAutoPrint: false,
        acceptsManualPrint: false,
        connected: false,
        profile,
        metadata,
      },
    ],
  };
  set({
    printers,
    ...derivePrinterCompatState(printers),
    savedBluetoothPrinters,
  });
  await get().discoverStarPrinters();
}
