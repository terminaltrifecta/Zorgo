import { NativeModules } from "react-native";

import { Platform } from "react-native";
import type {
  AndroidBluetoothDevice,
  InterfaceType,
  PrintState,
  SavedBluetoothPrinter,
  StarPrinter,
} from "./types";
import { createPrinterRecommendation, getDefaultProfile } from "./profiles";
import { getPrinterId } from "./routing";
import { getInterfaceTypeEnum } from "./starConnection";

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
    status: get().discoveredPrinters.length > 0 ? "discovered" : "initialized",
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
  const existing = get().discoveredPrinters;
  if (existing.some((p: any) => getPrinterId(p) === address)) return;
  const printer = {
    connectionSettings: {
      interfaceType: bluetoothInterfaceType,
      identifier: address,
      type: "Bluetooth",
    },
    information: { model: name || "Bluetooth Printer" },
  };
  const profiles = { ...get().printerProfiles };
  const metadata = { ...get().printerMetadata };
  profiles[address] = profiles[address] || getDefaultProfile(printer);
  metadata[address] = {
    ...metadata[address],
    printerId: address,
    model: String(name || "Bluetooth Printer"),
    interfaceType: "Bluetooth",
    connectionIdentifier: address,
    recommendation: createPrinterRecommendation(
      printer,
      profiles[address],
      metadata[address],
    ),
  };
  const displayName = name || "Bluetooth Printer";
  const prevSaved = get().savedBluetoothPrinters;
  const savedBluetoothPrinters = prevSaved.some((p) => p.address === address)
    ? prevSaved
    : [...prevSaved, { address, displayName }];
  set({
    discoveredPrinters: [...existing, printer as any],
    printerProfiles: profiles,
    printerMetadata: metadata,
    savedBluetoothPrinters,
  });
  await get().discoverStarPrinters();
}
