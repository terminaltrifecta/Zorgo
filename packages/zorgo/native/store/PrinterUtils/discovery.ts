import { Platform } from "react-native";
import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import { ensureAndroidLocationServicesEnabled } from "../../utils/androidBlePermissions";

import { StarDeviceDiscoveryManagerFactory } from "react-native-star-io10";

import {
  PrintersDiscovery,
  DeviceInfo,
  type DiscoveryPortType,
  PrinterConstants,
  Printer as EpsonPrinter,
  DiscoveryDeviceType,
} from "react-native-esc-pos-printer";

// Use the new types everywhere
import { Printer } from "./types";
import { PrintState, SetPrintState } from "../PrinterStore";

import { upsertCollectionEntry, createEntryFromDevice } from "./storeUtils";
import type {
  StarDeviceDiscoveryManager,
  StarPrinter,
} from "./types";

import { InterfaceType } from "react-native-star-io10";
import { PrinterStore } from "..";

// factory for making star manager object
export async function createStarManager(
  onManagerCreation: () => void
): Promise<void> {


  PrinterStore.setState({ status: "uninitialized" });
  try {

    // always create for all perms by default
    const interfaceTypes: InterfaceType[] = [
      InterfaceType.Lan,
      InterfaceType.Bluetooth,
      InterfaceType.Usb,
    ];

    const newManager = await StarDeviceDiscoveryManagerFactory.create(interfaceTypes);
    PrinterStore.setState({ StarManager: newManager, status: "initialized" });
    console.log("[discovery] star manager initialized", newManager);

    // step 3. set the discovery timeout per what the store specifies
    console.log("[discovery] setting discovery timeout", PrinterStore.getState().discoveryTimeout);
    newManager.discoveryTime = PrinterStore.getState().discoveryTimeout;

    // step 4. define what to do with the found printers
    // lets just add them to the store
    newManager.onPrinterFound = (printer: StarPrinter) => {
      PrinterStore.setState({ status: "discovered" });
      console.log("appending printer to store", printer.connectionSettings.identifier);

      // temporarily store newly discovered star printers
      PrinterStore.setState({ discoveredPrinters: { star: [...PrinterStore.getState().discoveredPrinters.star, printer], epson: [...PrinterStore.getState().discoveredPrinters.epson] } });

      console.log("just set the newly discovered printer to that array")
    };

    // callback from args
    onManagerCreation()

  } catch (error) {
    PrinterStore.setState({ status: "error", error: error as string });
    throw new Error(error as string);
  }
}

// helper to not run into any location errors should they happen
export async function ensureLocationServices(set: (partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>)) => void) {  // CHANGED
  // step 2. ensure location services are on. TODO: move this to init
  if (Platform.OS === "android") {
    const locOk = await ensureAndroidLocationServicesEnabled();
    if (!locOk) {
      set({
        status: "error",
        error:
          "Turn on Location (device switch) for Bluetooth printer discovery.",
      });
      return;
    }
  }
}

// discovers star printers and appends them to the PrinterStore
export async function discoverStarPrinters(
): Promise<void> {

  try {
    // step 3. make sure we've got the manager object
    const manager = PrinterStore.getState().StarManager;
    if (!manager) {
      PrinterStore.setState({ status: "error", error: "Manager not initialized" });
      return;
    }
    console.log("discovery.discoverStarPrintersAction: manager result", manager);

    // step 4. stop any previous discovery
    await manager.stopDiscovery();

    // step 5. start the discovery
    console.log("discovery.discoverStarPrintersAction: starting discovery");
    await manager.startDiscovery();
    PrinterStore.setState({ status: "discovering" });

    // what to do after the timeout is reached
    const handle = setTimeout(async () => {
      // step 1. stop discovery
      await manager.stopDiscovery();

      // step 2. filter out printers that are already in store
      dedupe()

      PrinterStore.getState().discoveredPrinters.star.forEach((p) => {
        const normalized = normalizePrinter({
          provider: "star",
          printer: p,
        })

        if (normalized) {
          PrinterStore.setState({ printers: [...PrinterStore.getState().printers, normalized] });
        }
      })

      PrinterStore.setState({ discoveredPrinters: { star: [], epson: PrinterStore.getState().discoveredPrinters.epson } })

      console.log("all printers ids in store at this point", PrinterStore.getState().printers.map((p) => p.id))

    }, PrinterStore.getState().discoveryTimeout);



  } catch (error) {
    PrinterStore.setState({ status: "error", error: error as string });
  }
}

// used prior to adding to the printers array
// that is, printers that can be used.
function dedupe(
) {
  console.log("dedupe function called");

  if (PrinterStore.getState().discoveredPrinters.star.length > 0) {
    console.log("star printers found, about to dedupe");
    const normalizedIds = new Set(
      PrinterStore.getState().printers
        .filter(p => p.provider === "star")
        .map(p => p.id)
    );

    const dedupedStar = PrinterStore.getState().discoveredPrinters.star.filter(p => {
      const id = p.connectionSettings.identifier;
      return !normalizedIds.has(id);
    });

    PrinterStore.setState({
      discoveredPrinters: {
        star: dedupedStar,
        epson: PrinterStore.getState().discoveredPrinters.epson,
      }
    });
  }


  if (PrinterStore.getState().discoveredPrinters.epson.length > 0) {
    console.log("epson printers found, about to dedupe");
    const normalizedIds = new Set(
      PrinterStore.getState().printers
        .filter(p => p.provider === "epson")
        .map((p) => {
          const d = p.device as DeviceInfo;
          return d.macAddress || d.bdAddress || d.ipAddress || d.target || "";
        })
    );

    const dedupedEpson = PrinterStore.getState().discoveredPrinters.epson.filter(p => {
      const id = (p.macAddress || p.bdAddress || p.ipAddress || p.target) as string;
      return id && !normalizedIds.has(id);
    });

    console.log("deduped epson printers", dedupedEpson);
    PrinterStore.setState({
      discoveredPrinters: {
        star: PrinterStore.getState().discoveredPrinters.star,
        epson: dedupedEpson,
      }
    });
  }
}

function normalizePrinter({
  provider,
  printer,
}: {
  provider: "star" | "epson";
  printer: unknown;
}): Printer | null {
  let normalized: Printer | null = null;

  if (provider === "star") {
    const starPrinter = printer as StarPrinter;

    normalized = {
      id: starPrinter.connectionSettings.identifier || "",
      name: starPrinter._information!._model,
      device: starPrinter,
      provider: "star",
      PrinterConfig: {
        interfaceType: "USB",
        acceptsAutoPrint: true,
        acceptsManualPrint: false,
        roles: {
          register: false,
          kitchen: true,
        },
        connected: false,
        profile: {
          dpi: 300,
          verticleScale: 1,
          threshold: 0,
          effectDiffussion: false,
        }
      }
    }

  } else if (provider === "epson") {
    const epsonPrinter = printer as DeviceInfo;

    const id =
      epsonPrinter.macAddress ||
      epsonPrinter.bdAddress ||
      epsonPrinter.ipAddress ||
      epsonPrinter.target ||
      "";

    normalized = {
      id,
      name: epsonPrinter.deviceName || "",
      device: epsonPrinter,
      provider: "epson",
      PrinterConfig: {
        interfaceType: "LAN",
        acceptsAutoPrint: true,
        acceptsManualPrint: false,
        roles: {
          register: false,
          kitchen: true,
        },
        connected: false,
        profile: {
          dpi: 300,
          verticleScale: 1,
          threshold: 0,
          effectDiffussion: false,
        }
      }
    }
  }

  return normalized;
}


// initializes the epson manager
export async function createEpsonManager(
  onManagerCreation: () => void
): Promise<void> {


  // clear previous epson manager in case settings from print store changed
  const prevManager = PrinterStore.getState().EpsonManager;
  if (prevManager) {
    try {
      await prevManager.stop();
    } catch {
      /* not discovering or already torn down */
    }
    PrinterStore.setState({ EpsonManager: null });
  }

  // what to do on discovery
  PrintersDiscovery.onDiscovery((devices: any[]) => {
    console.log("onDiscovery callback", devices);
    try {
      const manager = PrinterStore.getState().EpsonManager;
      if (!manager) {
        PrinterStore.setState({ status: "error", error: "Manager not initialized" });
        return;
      }

      // ADD THIS: populate discoveredPrinters.epson with the devices
      PrinterStore.setState({
        discoveredPrinters: {
          star: PrinterStore.getState().discoveredPrinters.star,
          epson: devices as DeviceInfo[]  // <-- THE MISSING LINE
        },
        status: "discovering"
      });

      dedupe();

      // rest of your normalization code...
      PrinterStore.getState().discoveredPrinters.epson.forEach((p) => {
        const normalized = normalizePrinter({
          provider: "epson",
          printer: p,
        });

        if (normalized) {
          PrinterStore.setState({ printers: [...PrinterStore.getState().printers, normalized] });
        }
      });

      // clear discovered
      PrinterStore.setState({
        discoveredPrinters: {
          star: PrinterStore.getState().discoveredPrinters.star,
          epson: []
        }
      });

    } catch (error) {
      PrinterStore.setState({ status: "error", error: error as string });
    }
  });

  // what to do on error
  PrintersDiscovery.onError((error: any) => {
    PrinterStore.setState({ status: "error", error: error as string });
  })

  // auto status handler ig
  PrintersDiscovery.onStatusChange((status: "discovering" | "inactive") => {
    if (status === "discovering") {
      PrinterStore.setState({ status: "discovering" });
    }
  })


  PrinterStore.setState({ EpsonManager: PrintersDiscovery });

  onManagerCreation();
}

export async function discoverEpsonPrinters() {
  console.log("discoverEpsonPrinters function called");
  const manager = PrinterStore.getState().EpsonManager;
  if (!manager) {
    PrinterStore.setState({ status: "error", error: "Manager not initialized" });
    return;
  }
  console.log("manager found, about to start epson discovery");
  await manager.start({ autoStop: true, timeout: PrinterStore.getState().discoveryTimeout });
}

