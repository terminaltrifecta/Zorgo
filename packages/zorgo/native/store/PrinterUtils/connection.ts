import { Platform } from "react-native";
import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import { ensureAndroidLocationServicesEnabled } from "../../utils/androidBlePermissions";
import {
  ensureEpsonDiscoveryAvailable,
  getEpsonDiscoveryPortTypeEnum,
  getEpsonPrintersDiscoveryClass,
  normalizeEpsonPrinter,
} from "./epsonConnection";

import { createStarDiscoveryManager } from "./starConnection";
import { upsertCollectionEntry, createEntryFromDevice } from "./storeUtils";
import type {
  Printer,
  PrintState,
  StarDeviceDiscoveryManager,
  StarPrinter,
  SetPrintState,
} from "./types";


// action bodies from store

export function connectAllPrinters(get: () => PrintState, set: SetPrintState) {
  get().printers.forEach((printer: Printer) => set({ printers: get().printers.map((p) => p.id === printer.id ? { ...p, connected: true } : p) }))

}

export function connectById(printerId: string, set: SetPrintState, get: () => PrintState) {


  const printer = get().printers.find((p) => p.id === printerId)
  if (!printer) {
    console.log("printer not found")
    return;
  }

  // set that specific printer in the store to connected
  set({ printers: get().printers.map((p) => p.id === printer.id ? { ...p, connected: true } : p) })


}

export function disconnectById(printerId: string, set: SetPrintState, get: () => PrintState) {

  const printer = get().printers.find((p) => p.id === printerId)
  if (!printer) {
    console.log("printer not found")
    return;
  }

  // set that specific printer in the store to disconnected
  set({ printers: get().printers.map((p) => p.id === printer.id ? { ...p, connected: false } : p) })


}
