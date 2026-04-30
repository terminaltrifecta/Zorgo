import type { PrinterAssignments, PrinterDevice, PrinterRole } from "./types";

export const DEFAULT_ASSIGNMENTS: PrinterAssignments = {
  register: [],
  kitchen: [],
};

export const DEFAULT_ROUTING = {
  autoPrintPrinterIds: [],
  manualPrintPrinterIds: [],
};

export function getPrinterId(printer: unknown): string {
  return String(
    (printer as PrinterDevice | undefined)?.connectionSettings?.identifier || "",
  );
}

export function filterValidPrinterIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return ids.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
}

export function getPrintersForRole(
  printers: PrinterDevice[],
  assignments: PrinterAssignments,
  connectedPrinterIds: string[],
  role: PrinterRole,
): PrinterDevice[] {
  const assignedIds = new Set(assignments[role] || []);
  const connectedIds = new Set(connectedPrinterIds);
  return printers.filter((printer) => {
    const id = getPrinterId(printer);
    return assignedIds.has(id) && connectedIds.has(id);
  });
}

export function getConnectedPrinters(
  printers: PrinterDevice[],
  connectedPrinterIds: string[],
): PrinterDevice[] {
  const connected = new Set(connectedPrinterIds);
  return printers.filter((printer) => connected.has(getPrinterId(printer)));
}
