import type {
  InterfaceType,
  PrinterDevice,
  StarDeviceDiscoveryManager,
} from "./types";

/*
file holds functions for interacting with the star printer library
*/

const printerMutexes = new Map<string, Promise<void>>();

let InterfaceTypeEnum: any;
let StarConnectionSettingsClass: any;
let StarDeviceDiscoveryManagerFactoryClass: any;
let StarPrinterClass: any;
let StarXpandCommandClass: any;

try {
  const starIO = require("react-native-star-io10");
  InterfaceTypeEnum = starIO.InterfaceType;
  StarConnectionSettingsClass = starIO.StarConnectionSettings;
  StarDeviceDiscoveryManagerFactoryClass =
    starIO.StarDeviceDiscoveryManagerFactory;
  StarPrinterClass = starIO.StarPrinter;
  StarXpandCommandClass = starIO.StarXpandCommand;
} catch (e) {
  console.warn(
    "react-native-star-io10 not installed. Printing features disabled.",
  );
}

export function getInterfaceTypeEnum(): any {
  return InterfaceTypeEnum;
}

export function getStarConnectionSettingsClass(): any {
  return StarConnectionSettingsClass;
}

export function getStarPrinterClass(): any {
  return StarPrinterClass;
}

export function getStarXpandCommandClass(): any {
  return StarXpandCommandClass;
}

export function getDefaultSelectedInterfaces(): InterfaceType[] {
  return [
    InterfaceTypeEnum?.Lan,
    InterfaceTypeEnum?.Usb,
    InterfaceTypeEnum?.Bluetooth,
  ].filter(Boolean);
}

export function ensureStarPrinterLibraryAvailable(): void {
  if (
    !StarConnectionSettingsClass ||
    !StarPrinterClass ||
    !StarXpandCommandClass
  ) {
    throw new Error("Star printer library not available");
  }
}

export function ensureStarDiscoveryAvailable(): void {
  if (!StarDeviceDiscoveryManagerFactoryClass) {
    throw new Error("Star printer library not available");
  }
}

export async function createStarDiscoveryManager(
  interfaces: InterfaceType[],
): Promise<StarDeviceDiscoveryManager> {
  ensureStarDiscoveryAvailable();
  return StarDeviceDiscoveryManagerFactoryClass.create(interfaces);
}

async function logPrinterDiagnostics(printer: any): Promise<void> {
  if (!__DEV__) {
    return;
  }
  try {
    const info = printer.information;
    const cs = printer.connectionSettings;

    console.log("[PrinterStore] ===== PRINTER DIAGNOSTICS =====");
    console.log(
      "[PrinterStore] [connection] interfaceType:",
      cs?.interfaceType,
    );
    console.log("[PrinterStore] [connection] identifier:", cs?.identifier);

    if (!info) {
      console.warn(
        "[PrinterStore] [info] printer.information is undefined — model/emulation unavailable",
      );
    } else {
      console.log("[PrinterStore] [info] model:", info.model);
      console.log("[PrinterStore] [info] emulation:", info.emulation);

      const detail = info.detail;
      if (!detail) {
        console.warn(
          "[PrinterStore] [info] detail is undefined (SDK < 1.8.0?)",
        );
      } else {
        const lan = detail.lan;
        if (lan) {
          console.log(
            "[PrinterStore] [detail/lan] macAddress:",
            lan.macAddress,
          );
          console.log("[PrinterStore] [detail/lan] ipAddress:", lan.ipAddress);
        }

        const bt = detail.bluetooth;
        if (bt) {
          console.log(
            "[PrinterStore] [detail/bluetooth] deviceName:",
            bt.deviceName,
          );
          console.log("[PrinterStore] [detail/bluetooth] address:", bt.address);
          console.log(
            "[PrinterStore] [detail/bluetooth] portName:",
            bt.portName,
          );
          console.log(
            "[PrinterStore] [detail/bluetooth] serialNumber:",
            bt.serialNumber,
          );
        }

        const btle = detail.bluetoothLE;
        if (btle) {
          console.log(
            "[PrinterStore] [detail/bluetoothLE] deviceName:",
            btle.deviceName,
          );
          console.log(
            "[PrinterStore] [detail/bluetoothLE] address:",
            btle.address,
          );
          console.log(
            "[PrinterStore] [detail/bluetoothLE] portName:",
            btle.portName,
          );
        }

        const usb = detail.usb;
        if (usb) {
          console.log("[PrinterStore] [detail/usb] portName:", usb.portName);
          console.log(
            "[PrinterStore] [detail/usb] productSerialNumber:",
            usb.productSerialNumber,
          );
          console.log(
            "[PrinterStore] [detail/usb] usbSerialNumber:",
            usb.usbSerialNumber,
          );
        }

        if (!lan && !bt && !btle && !usb) {
          console.warn(
            "[PrinterStore] [detail] all interface detail fields are null/undefined",
          );
        }
      }
    }

    try {
      const status = await printer.getStatus();
      console.log("[PrinterStore] [status] hasError:", status.hasError);
      console.log("[PrinterStore] [status] coverOpen:", status.coverOpen);
      console.log("[PrinterStore] [status] paperEmpty:", status.paperEmpty);
      console.log(
        "[PrinterStore] [status] paperNearEmpty:",
        status.paperNearEmpty,
      );
      console.log(
        "[PrinterStore] [status] drawerOpenCloseSignal:",
        status.drawerOpenCloseSignal,
      );
      if (status.detail) {
        console.log(
          "[PrinterStore] [status/detail]",
          JSON.stringify(status.detail),
        );
      }
    } catch (statusErr) {
      console.warn("[PrinterStore] [status] getStatus() failed:", statusErr);
    }

    console.log("[PrinterStore] ===== END DIAGNOSTICS =====");
  } catch (diagErr) {
    console.warn("[PrinterStore] Diagnostics threw unexpectedly:", diagErr);
  }
}

export async function withStarPrinter(
  selectedPrinter: PrinterDevice,
  fn: (printer: any) => Promise<void>,
): Promise<void> {
  ensureStarPrinterLibraryAvailable();

  const id = String(
    selectedPrinter?.connectionSettings?.identifier || "default",
  );
  let releaseMutex!: () => void;
  const acquired = new Promise<void>((resolve) => {
    releaseMutex = resolve;
  });
  const prev = printerMutexes.get(id) ?? Promise.resolve();
  printerMutexes.set(id, acquired);

  await prev;

  const settings = new StarConnectionSettingsClass();
  settings.interfaceType = selectedPrinter.connectionSettings?.interfaceType;
  settings.identifier = selectedPrinter.connectionSettings?.identifier;

  const printer = new StarPrinterClass(settings);
  try {
    await printer.open();
    await logPrinterDiagnostics(printer);
    await fn(printer);
  } finally {
    try {
      await printer.close();
    } catch (e) {
      console.warn("close failed:", e);
    }
    try {
      await printer.dispose();
    } catch (e) {
      console.warn("dispose failed:", e);
    }
    releaseMutex();
  }
}
