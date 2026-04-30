import type {
  PrinterAssignments,
  PrinterCollections,
  PrinterDevice,
  PrinterProvider,
  PrinterRole,
  PrinterRouting,
} from "./types";


/*
functions for routing orders to the correct printer
*/

export const DEFAULT_ASSIGNMENTS: PrinterAssignments = {
  register: [],
  kitchen: [],
};

export const DEFAULT_ROUTING = {
  autoPrintPrinterIds: [],
  manualPrintPrinterIds: [],
};

export const DEFAULT_PRINTER_COLLECTIONS: PrinterCollections = {
  star: [],
  epson: [],
};

export function getPrinterProvider(printer: unknown): PrinterProvider {
  const provider = (printer as PrinterDevice | undefined)?.provider;
  if (provider === "epson" || provider === "star") return provider;
  return "star";
}

export function getNativePrinterId(printer: unknown): string {
  return String(
    (printer as PrinterDevice | undefined)?.connectionSettings?.identifier || "",
  );
}

export function getCompositePrinterId(
  provider: PrinterProvider,
  nativeId: string,
): string {
  if (!nativeId) return "";
  return nativeId.startsWith(`${provider}:`) ? nativeId : `${provider}:${nativeId}`;
}

export function getPrinterId(printer: unknown): string {
  const typed = printer as PrinterDevice | undefined;
  if (typed?.zorgoPrinterId) return typed.zorgoPrinterId;
  const nativeId = getNativePrinterId(printer);
  return getCompositePrinterId(getPrinterProvider(printer), nativeId);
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

export function flattenPrinterCollections(
  printers: PrinterCollections | undefined,
): PrinterDevice[] {
  if (!printers) return [];
  return [...printers.star, ...printers.epson].map((entry) => ({
    ...(entry.printer as PrinterDevice),
    provider: entry.provider,
    zorgoPrinterId: entry.id,
  }));
}

export function findPrinterEntry(
  printers: PrinterCollections,
  printerId: string,
) {
  return [...printers.star, ...printers.epson].find(
    (entry) => entry.id === printerId,
  );
}

export function derivePrinterAssignments(
  printers: PrinterCollections,
): PrinterAssignments {
  const assignments: PrinterAssignments = { register: [], kitchen: [] };
  for (const entry of [...printers.star, ...printers.epson]) {
    for (const role of entry.roles) {
      assignments[role].push(entry.id);
    }
  }
  return assignments;
}

export function derivePrinterRouting(
  printers: PrinterCollections,
): PrinterRouting {
  const routing: PrinterRouting = {
    autoPrintPrinterIds: [],
    manualPrintPrinterIds: [],
  };
  for (const entry of [...printers.star, ...printers.epson]) {
    if (entry.acceptsAutoPrint) routing.autoPrintPrinterIds.push(entry.id);
    if (entry.acceptsManualPrint) routing.manualPrintPrinterIds.push(entry.id);
  }
  return routing;
}

export function deriveConnectedPrinterIds(printers: PrinterCollections): string[] {
  return [...printers.star, ...printers.epson]
    .filter((entry) => entry.connected)
    .map((entry) => entry.id);
}

export function derivePrinterProfiles(printers: PrinterCollections) {
  return Object.fromEntries(
    [...printers.star, ...printers.epson].map((entry) => [entry.id, entry.profile]),
  );
}

export function derivePrinterMetadata(printers: PrinterCollections) {
  return Object.fromEntries(
    [...printers.star, ...printers.epson].map((entry) => [
      entry.id,
      entry.metadata,
    ]),
  );
}

export function derivePrinterCompatState(printers: PrinterCollections) {
  return {
    printerAssignments: derivePrinterAssignments(printers),
    printerRouting: derivePrinterRouting(printers),
    printerProfiles: derivePrinterProfiles(printers),
    printerMetadata: derivePrinterMetadata(printers),
    connectedPrinterIds: deriveConnectedPrinterIds(printers),
  };
}
