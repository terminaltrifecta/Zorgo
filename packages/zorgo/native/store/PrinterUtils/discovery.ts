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

import PrinterDiscovery, { DeviceInfo, PrintersDiscovery } from "react-native-esc-pos-printer";

import {
  Printer as EpsonPrinter,
  PrinterConstants,
  DiscoveryDeviceType,

} from "react-native-esc-pos-printer";



export async function createStarManager(
  get: () => PrintState,
  set: SetPrintState,
  onManagerCreation: () => void
): Promise<void> {
  const prevHandle = get().discoveryTimeoutHandle;
  if (prevHandle) {
    clearTimeout(prevHandle);
    set({ discoveryTimeoutHandle: null });
  }
  const prevManager = get().StarManager;
  if (prevManager) {
    try {
      await prevManager.stopDiscovery();
    } catch {
      /* not discovering or already torn down */
    }
    set({ StarManager: null });
  }

  set({ status: "uninitialized" });
  try {

    // step 1. get interfacers star can connect by. bluetooth, lan and usb
    const interfaces = get().selectedInterfaces;
    if (!interfaces.length) {
      console.log()
      set({ error: "No Star discovery interfaces configured; check react-native-star-io10 initialization" })
    }

    // step 2. create a new manager object with said interfaces. set this into the store
    console.log("[discovery] initializing star manager with interfaces", interfaces);
    const newManager = await createStarDiscoveryManager(interfaces);
    set({ StarManager: newManager, status: "initialized" });
    console.log("[discovery] star manager initialized", newManager);

    // step 3. set the discovery timeout per what the store specifies
    console.log("[discovery] setting discovery timeout", get().discoveryTimeout);
    newManager.discoveryTime = get().discoveryTimeout;


    // step 4. define what to do with the found printers
    // lets just add them to the store
    newManager.onPrinterFound = (printer: StarPrinter) => {
      set({ status: "discovered" });
      console.log("appending printer to store", printer.connectionSettings.identifier);


      // temporarily store newly discovered star printers
      set({ discoveredPrinters: { star: [...get().discoveredPrinters.star, printer], epson: [...get().discoveredPrinters.epson] } });

      console.log("just set the newly discovered printer to that array")




    };

    // callback from args
    onManagerCreation()



  } catch (error) {
    set({ status: "error", error: error as string });
    throw new Error(error as string);
  }
}


export async function ensureLocationServices(set: SetPrintState) {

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
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  // step 1. clear previous discovery timeout
  const prevHandle = get().discoveryTimeoutHandle;
  if (prevHandle) {
    clearTimeout(prevHandle);
    set({ discoveryTimeoutHandle: null });
  }


  try {



    // step 3. make sure we've got the manager object
    const manager = get().StarManager;
    if (!manager) throw new Error("Manager not initialized");
    console.log("discovery.discoverStarPrintersAction: manager result", manager);

    // step 4. stop any previous discovery
    await manager.stopDiscovery();

    // step 5. start the discovery
    console.log("discovery.discoverStarPrintersAction: starting discovery");
    await manager.startDiscovery();
    set({ status: "discovering" });

    // what to do after the timeout is reached
    const handle = setTimeout(async () => {

      // step 1. stop discovery
      await manager.stopDiscovery();

      // step 2. filter out printers that are already in store
      starDedupe(get, set)

      // step 3. update connection status to all printers
      // make sure nothing is stale
      starUpdateAvailability(get, set)

      console.log("all printers ids in store at this point", get().printers.map((p) => p.id))

      // clear star printers
      set({ discoveredPrinters: { star: [], epson: [...get().discoveredPrinters.epson] } })
    }, get().discoveryTimeout);



    set({ discoveryTimeoutHandle: handle });
  } catch (error) {
    set({ status: "error", error: error as string });
  }
}

// only sets printers that are not in store to the store
function starDedupe(get: () => PrintState, set: SetPrintState) {

  get().discoveredPrinters.star.forEach((newPrinter) => {


    // exclude adding printers if they're already in store
    if (get().printers.find((p) => p.id === newPrinter.connectionSettings.identifier)) {
      console.log("printer already in store", newPrinter.connectionSettings.identifier);
      return;
    } else {


      set({
        printers: [...get().printers, {
          id: newPrinter.connectionSettings.identifier || "",
          device: newPrinter,
          PrinterConfig: {
            interfaceType: "not sure",
            acceptsAutoPrint: false,
            acceptsManualPrint: false,
            roles: [],
            connected: false,
            profile: {
              dpi: 300,
              verticleScale: 1,
              threshold: 0,
              effectDiffussion: false,
            }
          }
        } as Printer]
      });
    }
  })


}

// disconnect all printers from the store that are no longer present
function starUpdateAvailability(get: () => PrintState, set: SetPrintState) {


  get().printers.forEach((printer) => {
    if (!get().discoveredPrinters.star.find((p) => p.connectionSettings.identifier === printer.id)) {
      set({ printers: get().printers.map((p) => p.id === printer.id ? { ...p, connected: false } : p) });
      console.log("disconnecting printer", printer.id)
    }

  })

}


function epsonDedupe() {

}




// discovers epson printers and appends them to the PrinterStore
export async function discoverEpsonPrinters(
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  try {


    // init some stuff

    const DiscoveryPortType = getEpsonDiscoveryPortTypeEnum();
    const removers: Array<() => void> = [];

    const addRemover = (remove: unknown) => {
      if (typeof remove === "function") {
        removers.push(() => {
          remove();
        });
      } else if (
        remove &&
        typeof (remove as { remove?: unknown }).remove === "function"
      ) {
        removers.push(() => {
          (remove as { remove: () => void }).remove();
        });
      }
    };

    const cleanup = () => {
      for (const remove of removers) {
        try {
          remove();
        } catch {
          /* listener already removed */
        }
      }
    };

    const allPortsFilter =
      DiscoveryPortType?.PORTTYPE_ALL != null
        ? { portType: DiscoveryPortType.PORTTYPE_ALL }
        : undefined;

    try {
      await PrintersDiscovery.stop?.();
    } catch {
      /* no active Epson discovery */
    }

    await new Promise<void>((resolve, reject) => {
      const timeoutHandle = setTimeout(() => {
        cleanup();
        resolve();
      }, get().discoveryTimeout + 500);

      addRemover(
        PrintersDiscovery.onDiscovery((devices: DeviceInfo[]) => {


          devices.forEach((device: DeviceInfo) => {

            console.log("HUDFSGFIHDFSFSU", device);

            set({
              discoveredPrinters: {
                star: [...get().discoveredPrinters.star],
                epson: [...get().discoveredPrinters.epson, ...printers]
              }
            })

          })





          console.log("disvovered epson printers", devices);


          set({ status: "discovered" });
        }),
      );

      addRemover(
        PrintersDiscovery.onStatusChange((status: string) => {
          if (status === "discovering") set({ status: "discovering" });
          if (status === "inactive") {
            clearTimeout(timeoutHandle);
            cleanup();
            resolve();
          }
        }),
      );

      addRemover(
        PrintersDiscovery.onError((error: unknown) => {
          clearTimeout(timeoutHandle);
          cleanup();
          reject(error);
        }),
      );

      PrintersDiscovery.start({
        timeout: get().discoveryTimeout,
        filterOption: allPortsFilter,
      });
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

  }
}
