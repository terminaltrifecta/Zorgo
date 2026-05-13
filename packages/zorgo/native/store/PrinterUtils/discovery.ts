import { Platform } from "react-native";
import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "../../utils/androidBlePermissions";

import { StarDeviceDiscoveryManagerFactory, StarPrinter } from "react-native-star-io10";

import {
  PrintersDiscovery,
  DeviceInfo,
  type DiscoveryPortType,
  PrinterConstants,
  Printer as EpsonSdkPrinter,
} from "react-native-esc-pos-printer";
import { EpsonPrinter, StarPrinter as StarPrinterDevice } from "./Printer";

// Use the new types everywhere
import { Printer } from "../../../universal/interfaces";
import { PrintState, SetPrintState } from "../PrinterStore";


import { InterfaceType } from "react-native-star-io10";
import { PrinterStore } from "..";

let starDiscoveryTimeoutHandle: ReturnType<typeof setTimeout> | null = null;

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

    // Buffer Star SDK printers during discovery. They become connectable only
    // after discovery stops, matching the legacy lifecycle.
    newManager.onPrinterFound = (printer: StarPrinter) => {
      PrinterStore.setState({ status: "discovered" });
      console.log("appending printer to store", printer.connectionSettings.identifier);
      printer.connectionSettings.autoSwitchInterface = false;

      PrinterStore.setState({
        discoveredPrinters: {
          star: [...PrinterStore.getState().discoveredPrinters.star, printer],
          epson: [...PrinterStore.getState().discoveredPrinters.epson],
        }
      });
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
    if (starDiscoveryTimeoutHandle) {
      clearTimeout(starDiscoveryTimeoutHandle);
      starDiscoveryTimeoutHandle = null;
    }

    if (Platform.OS === "android") {
      const granted = await ensureAndroidBlePermissions();
      if (!granted) {
        const message =
          "Bluetooth permissions are required to discover Star printers.";
        PrinterStore.setState({ status: "error", error: message });
        throw new Error(message);
      }
    }

    // step 3. make sure we've got the manager object
    const manager = PrinterStore.getState().StarManager;
    if (!manager) {
      PrinterStore.setState({ status: "error", error: "Manager not initialized" });
      return;
    }
    console.log("discovery.discoverStarPrintersAction: manager result", manager);


    // step 4. stop any previous discovery
    await manager.stopDiscovery();
    PrinterStore.setState({
      discoveredPrinters: {
        star: [],
        epson: PrinterStore.getState().discoveredPrinters.epson,
      }
    });

    // step 5. start the discovery
    console.log("discovery.discoverStarPrintersAction: starting discovery");
    await manager.startDiscovery();
    PrinterStore.setState({ status: "discovering" });

    starDiscoveryTimeoutHandle = setTimeout(async () => {
      try {
        await manager.stopDiscovery();
        normalizeDiscoveredStarPrinters();
      } catch (error) {
        PrinterStore.setState({ status: "error", error: error as string });
      } finally {
        starDiscoveryTimeoutHandle = null;
      }
    }, PrinterStore.getState().discoveryTimeout);

  } catch (error) {
    PrinterStore.setState({ status: "error", error: error as string });
  }
}

function getEpsonDeviceId(device: DeviceInfo): string {
  return (device.macAddress || device.bdAddress || device.ipAddress || device.target || "") as string;
}

function dedupeStarPrinters(printers: StarPrinter[]): StarPrinter[] {
  console.log("star printers found, about to dedupe");
  const normalizedIds = new Set(
    Array.from(PrinterStore.getState().printers.values())
      .filter(p => p.provider === "star")
      .map(p => p.id)
  );
  const seenIds = new Set<string>();

  return printers.filter(p => {
    const id = p.connectionSettings.identifier;
    if (!id || normalizedIds.has(id) || seenIds.has(id)) return false;
    seenIds.add(id);
    return true;
  });
}

function normalizeDiscoveredStarPrinters() {
  const discoveredStarPrinters = dedupeStarPrinters(PrinterStore.getState().discoveredPrinters.star);

  discoveredStarPrinters.forEach((p) => {
    const normalized = new StarPrinterDevice(
      p.connectionSettings.identifier,
      p.information?.model ? String(p.information.model) : p.connectionSettings.identifier,
      p,
      {
        interfaceType: {
          name: "interfaceType",
          type: "readonly",
          value: String(p.connectionSettings.interfaceType),
        },
        model: {
          name: "model",
          type: "readonly",
          value: p.information?.model ? String(p.information.model) : "",
        },
      }
    );

    PrinterStore.getState().addPrinter(normalized);
  })

  PrinterStore.setState({
    discoveredPrinters: {
      star: [],
      epson: PrinterStore.getState().discoveredPrinters.epson,
    },
    status: PrinterStore.getState().printers.size > 0 ? "discovered" : "initialized",
  });

  console.log("all printers ids in store at this point", Array.from(PrinterStore.getState().printers.keys()))
}

function dedupeEpsonPrinters(printers: DeviceInfo[]): DeviceInfo[] {
  console.log("epson printers found, about to dedupe");
  const normalizedIds = new Set(
    Array.from(PrinterStore.getState().printers.values())
      .filter(p => p.provider === "epson")
      .map((p) => p.id)
  );

  return printers.filter(p => {
    const id = getEpsonDeviceId(p);
    return id && !normalizedIds.has(id);
  });
}

// used prior to adding to the printers array
// that is, printers that can be used.
function dedupe(
) {
  console.log("dedupe function called");

  if (PrinterStore.getState().discoveredPrinters.star.length > 0) {
    const dedupedStar = dedupeStarPrinters(PrinterStore.getState().discoveredPrinters.star);

    PrinterStore.setState({
      discoveredPrinters: {
        star: dedupedStar,
        epson: PrinterStore.getState().discoveredPrinters.epson,
      }
    });
  }


  if (PrinterStore.getState().discoveredPrinters.epson.length > 0) {
    const dedupedEpson = dedupeEpsonPrinters(PrinterStore.getState().discoveredPrinters.epson);

    console.log("deduped epson printers", dedupedEpson);
    PrinterStore.setState({
      discoveredPrinters: {
        star: PrinterStore.getState().discoveredPrinters.star,
        epson: dedupedEpson,
      }
    });
  }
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

      const discoveredEpsonPrinters = dedupeEpsonPrinters(devices as DeviceInfo[]);
      console.log("deduped epson printers", discoveredEpsonPrinters);

      // rest of your normalization code...
      discoveredEpsonPrinters.forEach((p) => {

        const printer = new EpsonSdkPrinter(p);
        const normalized = new EpsonPrinter(
          getEpsonDeviceId(p),
          printer.deviceName,
          printer
        );

        PrinterStore.getState().addPrinter(normalized);
      });

      PrinterStore.setState({
        status: "discovered",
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
