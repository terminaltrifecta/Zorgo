import { Printer as EpsonPrinter } from "react-native-esc-pos-printer";

let EpsonPrintersDiscoveryClass: any;
let EpsonDiscoveryPortTypeEnum: any;
let EpsonPrinterClass: any;
let EpsonPrinterConstants: any;

try {
  const epson = require("react-native-esc-pos-printer");
  EpsonPrintersDiscoveryClass = epson.PrintersDiscovery;
  EpsonDiscoveryPortTypeEnum = epson.DiscoveryPortType;
  EpsonPrinterClass = epson.Printer;
  EpsonPrinterConstants = epson.PrinterConstants;
} catch (e) {
  console.warn(
    "react-native-esc-pos-printer not installed. Epson printer discovery disabled.",
  );
}

export function getEpsonPrintersDiscoveryClass(): any {
  return EpsonPrintersDiscoveryClass;
}

export function getEpsonDiscoveryPortTypeEnum(): any {
  return EpsonDiscoveryPortTypeEnum;
}

export function ensureEpsonDiscoveryAvailable(): void {
  if (!EpsonPrintersDiscoveryClass) {
    throw new Error("Epson printer discovery library not available");
  }
}

export function ensureEpsonPrinterAvailable(): void {
  if (!EpsonPrinterClass) {
    throw new Error("Epson printer library not available");
  }
}

export function getEpsonPrinterClass(): any {
  return EpsonPrinterClass;
}

export function getEpsonPrinterConstants(): any {
  return EpsonPrinterConstants;
}

export async function withEpsonPrinter(
  selectedPrinter: EpsonPrinter,
  fn: (printer: any) => Promise<void>,
): Promise<void> {
  ensureEpsonPrinterAvailable();
  const target =
    selectedPrinter.epsonDeviceInfo?.target ||
    selectedPrinter.connectionSettings?.identifier;
  if (!target) throw new Error("Epson printer target missing");
  const printer = new EpsonPrinterClass({
    target,
    deviceName:
      selectedPrinter.epsonDeviceInfo?.deviceName ||
      selectedPrinter.information?.model ||
      "Epson Printer",
  });
  try {
    if (
      typeof EpsonPrinterClass.tryToConnectUntil === "function" &&
      EpsonPrinterConstants?.TRUE != null
    ) {
      await EpsonPrinterClass.tryToConnectUntil(
        printer,
        (status: any) =>
          status?.online?.statusCode === EpsonPrinterConstants.TRUE,
      );
    } else {
      await printer.connect();
    }
    await fn(printer);
  } finally {
    try {
      await printer.disconnect();
    } catch (e) {
      console.warn("Epson disconnect failed:", e);
    }
  }
}

export function normalizeEpsonPrinter(device: any): EpsonPrinter | null {
  const target = String(device?.target || "");
  if (!target) return null;

  const model = String(device?.deviceName || "Epson Printer");
  const deviceType = String(device?.deviceType || "TYPE_PRINTER");
  const portType = target.split(":")[0] || "Epson";

  return {
    provider: "epson",
    connectionSettings: {
      identifier: target,
      type: portType,
    },
    information: {
      model,
      emulation: "ESC/POS",
      detail: {
        epson: {
          target,
          deviceType,
          ipAddress: device?.ipAddress,
          macAddress: device?.macAddress,
          bdAddress: device?.bdAddress,
        },
      },
    },
    epsonDeviceInfo: {
      target,
      deviceName: model,
      deviceType,
      ipAddress: device?.ipAddress,
      macAddress: device?.macAddress,
      bdAddress: device?.bdAddress,
    },
  };
}

