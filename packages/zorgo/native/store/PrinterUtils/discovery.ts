import { Platform } from "react-native";
import {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManagerFactory,
  StarPrinter as StarSdkPrinter,
} from "react-native-star-io10";
import {
  DeviceInfo,
  Printer as EpsonSdkPrinter,
  PrintersDiscovery,
} from "react-native-esc-pos-printer";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "../../utils/androidBlePermissions";
import {
  EpsonPrinter,
  type Printer,
  StarPrinter as StarPrinterDevice,
} from "./Printer";

export interface DiscoveredPrinterDevices {
  star: StarSdkPrinter[];
  epson: DeviceInfo[];
}

interface DiscoverPrinterDevicesArgs {
  starManager: StarDeviceDiscoveryManager;
  epsonManager: typeof PrintersDiscovery;
  discoveryTimeout: number;
  starDiscoveryTimeout?: number;
  epsonDiscoveryTimeout?: number;
}

export async function createStarManager(
  discoveryTimeout?: number
): Promise<StarDeviceDiscoveryManager> {
  const manager = await StarDeviceDiscoveryManagerFactory.create([
    InterfaceType.Lan,
    InterfaceType.Bluetooth,
    InterfaceType.Usb,
  ]);

  if (discoveryTimeout !== undefined) {
    manager.discoveryTime = discoveryTimeout;
  }

  return manager;
}

export async function createEpsonManager(): Promise<typeof PrintersDiscovery> {
  return PrintersDiscovery;
}

export async function ensureLocationServices(): Promise<void> {
  if (Platform.OS !== "android") return;

  const locOk = await ensureAndroidLocationServicesEnabled();
  if (!locOk) {
    throw new Error("Turn on Location (device switch) for Bluetooth printer discovery.");
  }
}

export async function discoverStarPrinters(
  manager: StarDeviceDiscoveryManager,
  discoveryTimeout: number
): Promise<StarSdkPrinter[]> {
  await ensureStarDiscoveryPermissions();

  const discoveredPrinters: StarSdkPrinter[] = [];

  manager.discoveryTime = discoveryTimeout;
  manager.onPrinterFound = (printer: StarSdkPrinter) => {
    printer.connectionSettings.autoSwitchInterface = false;
    discoveredPrinters.push(printer);
  };

  await manager.stopDiscovery();
  await manager.startDiscovery();
  await wait(discoveryTimeout);
  await manager.stopDiscovery();

  return discoveredPrinters;
}

export async function discoverEpsonPrinters(
  manager: typeof PrintersDiscovery,
  discoveryTimeout: number
): Promise<DeviceInfo[]> {
  return new Promise((resolve, reject) => {
    let discoveredPrinters: DeviceInfo[] = [];
    let settled = false;
    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (fallbackTimeout) clearTimeout(fallbackTimeout);
      resolve(discoveredPrinters);
    };

    manager.onDiscovery((devices: DeviceInfo[]) => {
      discoveredPrinters = devices;
    });

    manager.onError((error: unknown) => {
      if (settled) return;
      settled = true;
      if (fallbackTimeout) clearTimeout(fallbackTimeout);
      reject(error);
    });

    manager.onStatusChange((status: "discovering" | "inactive") => {
      if (status === "inactive") {
        finish();
      }
    });

    fallbackTimeout = setTimeout(() => {
      manager
        .stop()
        .catch(() => undefined)
        .finally(finish);
    }, discoveryTimeout + 500);

    manager
      .start({ autoStop: true, timeout: discoveryTimeout })
      .catch((error: unknown) => {
        if (settled) return;
        settled = true;
        if (fallbackTimeout) clearTimeout(fallbackTimeout);
        reject(error);
      });
  });
}

export async function discoverPrinterDevices({
  starManager,
  epsonManager,
  discoveryTimeout,
  starDiscoveryTimeout = discoveryTimeout,
  epsonDiscoveryTimeout = discoveryTimeout,
}: DiscoverPrinterDevicesArgs): Promise<DiscoveredPrinterDevices> {
  const [star, epson] = await Promise.all([
    discoverStarPrinters(starManager, starDiscoveryTimeout),
    discoverEpsonPrinters(epsonManager, epsonDiscoveryTimeout),
  ]);

  return { star, epson };
}

export function createNormalizedPrinters(
  discoveredStarPrinters: StarSdkPrinter[],
  discoveredEpsonPrinters: DeviceInfo[]
): Printer[] {
  return [
    ...discoveredStarPrinters.map(createNormalizedStarPrinter),
    ...discoveredEpsonPrinters.map(createNormalizedEpsonPrinter),
  ];
}

export function dedupeNormalizedPrinters(
  printers: Printer[],
  existingPrinters: Map<string, Printer> = new Map()
): Printer[] {
  const existingIds = new Set(
    Array.from(existingPrinters.values()).map((printer) => getPrinterKey(printer))
  );
  const seenIds = new Set<string>();

  return printers.filter((printer) => {
    const key = getPrinterKey(printer);
    if (existingIds.has(key) || seenIds.has(key)) return false;

    seenIds.add(key);
    return true;
  });
}

export function getEpsonDeviceId(device: DeviceInfo): string {
  return String(device.macAddress || device.bdAddress || device.ipAddress || device.target || "");
}

function createNormalizedStarPrinter(printer: StarSdkPrinter): Printer {
  const id = printer.connectionSettings.identifier;
  const modelName = printer.information?.model ? String(printer.information.model) : "";

  // model is passed in info so the PrinterDevice constructor can call
  // createDefaultPrinterInfo(model) to initialize dpi from the dictionary.
  return new StarPrinterDevice(
    id,
    modelName || id,
    printer,
    {
      interfaceType: {
        name: "interfaceType",
        type: "readonly",
        value: String(printer.connectionSettings.interfaceType),
      },
      model: {
        name: "model",
        type: "readonly",
        value: modelName,
      },
    }
  );
}

function createNormalizedEpsonPrinter(device: DeviceInfo): Printer {
  const printer = new EpsonSdkPrinter(device);
  const id = getEpsonDeviceId(device);

  return new EpsonPrinter(id, printer.deviceName || id, printer);
}

function getPrinterKey(printer: Printer): string {
  return `${printer.provider}:${printer.id}`;
}

async function ensureStarDiscoveryPermissions(): Promise<void> {
  if (Platform.OS !== "android") return;

  const granted = await ensureAndroidBlePermissions();
  if (!granted) {
    throw new Error("Bluetooth permissions are required to discover Star printers.");
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
