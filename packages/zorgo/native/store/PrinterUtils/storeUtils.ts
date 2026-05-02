import {
  createPrinterRecommendation,
  getDefaultProfile,
  normalizeProfile,
} from "./profiles";
import {
  derivePrinterCompatState,
  filterValidPrinterIds,
  getCompositePrinterId,
  getPrinterProvider,
} from "./routing";
import { normalizeSavedBluetooth, rebuildDiscoveredFromSavedBluetooth } from "./bluetooth";
import type {
  PrinterAssignments,
  PrinterCollections,
  PrinterDevice,
  PrinterMetadata,
  PrinterProfile,
  PrinterRole,
  PrinterRouting,
  PrintState,
  ProviderPrinterEntry,
} from "./types";

export function hasId(ids: string[], id: string, nativeId: string): boolean {
  return ids.includes(id) || ids.includes(nativeId);
}
/*
in order to preserve restaurant saved profiles,
this file translates old printer object shapes to updated ones
*/

export function createEntryFromDevice(
  printer: PrinterDevice,
  collections: PrinterCollections,
  assignments: PrinterAssignments,
  routing: PrinterRouting,
  profiles: Record<string, PrinterProfile>,
  metadataById: Record<string, PrinterMetadata>,
  connectedIds: string[],
): ProviderPrinterEntry {
  const p = getPrinterProvider(printer);
  const provider = p === "epson" ? "epson" : "star";
  const nativeId = String(printer.connectionSettings?.identifier || "");
  const id = getCompositePrinterId(provider, nativeId);
  const existing = [...collections.star, ...collections.epson].find(
    (entry) => entry.id === id,
  );
  const profile =
    profiles[id] ||
    profiles[nativeId] ||
    existing?.profile ||
    getDefaultProfile(printer);
  const existingMetadata = metadataById[id] || metadataById[nativeId];
  const metadata: PrinterMetadata = {
    ...(existingMetadata || existing?.metadata || { printerId: id }),
    printerId: id,
    model:
      existingMetadata?.model ||
      existing?.metadata.model ||
      printer.information?.model,
    recommendation: createPrinterRecommendation(
      printer,
      profile,
      existingMetadata || existing?.metadata,
    ),
  };

  return {
    id,
    provider,
    printer: {
      ...printer,
      provider,
      zorgoPrinterId: id,
    },
    nativeId,
    interfaceType: String(printer.connectionSettings?.type || ""),
    roles: (["register", "kitchen"] as PrinterRole[]).filter((role) =>
      hasId(assignments[role] || [], id, nativeId),
    ),
    acceptsAutoPrint:
      hasId(routing.autoPrintPrinterIds || [], id, nativeId) ||
      existing?.acceptsAutoPrint ||
      false,
    acceptsManualPrint:
      hasId(routing.manualPrintPrinterIds || [], id, nativeId) ||
      existing?.acceptsManualPrint ||
      false,
    connected:
      hasId(connectedIds, id, nativeId) || existing?.connected || false,
    profile,
    metadata,
  };
}

export function upsertCollectionEntry(
  collections: PrinterCollections,
  entry: ProviderPrinterEntry,
): PrinterCollections {
  if (entry.provider === "epson") {
    return {
      ...collections,
      epson: [
        ...collections.epson.filter((existing) => existing.id !== entry.id),
        entry as PrinterCollections["epson"][number],
      ],
    };
  }

  return {
    ...collections,
    star: [
      ...collections.star.filter((existing) => existing.id !== entry.id),
      entry as PrinterCollections["star"][number],
    ],
  };
}

export function hydratePrinterStoreState(
  persistedState: any,
  currentState: PrintState,
  bluetoothInterfaceType?: any,
): PrintState {
  const persisted = persistedState || {};
  const oldRegister = Array.isArray(persisted?.printerAssignments?.register)
    ? persisted.printerAssignments.register
    : [];
  const oldKitchen = Array.isArray(persisted?.printerAssignments?.kitchen)
    ? persisted.printerAssignments.kitchen
    : [];
  const oldDrawer = Array.isArray(persisted?.printerAssignments?.drawer)
    ? persisted.printerAssignments.drawer
    : [];
  const registerMerged = new Set<string>([...oldRegister, ...oldDrawer]);
  const mergedAssignments: PrinterAssignments = {
    register: [...registerMerged],
    kitchen: oldKitchen,
  };

  const persistedRouting = persisted.printerRouting || {};
  const oldAutoRoles = Array.isArray(persistedRouting.autoPrintRoles)
    ? persistedRouting.autoPrintRoles
    : [];
  const oldManualRoles = Array.isArray(persistedRouting.manualPrintRoles)
    ? persistedRouting.manualPrintRoles
    : [];
  const autoIdsFromRoles = new Set<string>();
  const manualIdsFromRoles = new Set<string>();
  if (oldAutoRoles.includes("register")) {
    for (const id of mergedAssignments.register) autoIdsFromRoles.add(id);
  }
  if (oldAutoRoles.includes("kitchen")) {
    for (const id of mergedAssignments.kitchen) autoIdsFromRoles.add(id);
  }
  if (oldManualRoles.includes("register")) {
    for (const id of mergedAssignments.register) manualIdsFromRoles.add(id);
  }
  if (oldManualRoles.includes("kitchen")) {
    for (const id of mergedAssignments.kitchen) manualIdsFromRoles.add(id);
  }

  const mergedRouting: PrinterRouting = {
    autoPrintPrinterIds:
      filterValidPrinterIds(persistedRouting.autoPrintPrinterIds).length > 0
        ? filterValidPrinterIds(persistedRouting.autoPrintPrinterIds)
        : [...autoIdsFromRoles],
    manualPrintPrinterIds:
      filterValidPrinterIds(persistedRouting.manualPrintPrinterIds).length > 0
        ? filterValidPrinterIds(persistedRouting.manualPrintPrinterIds)
        : [...manualIdsFromRoles],
  };

  const mergedProfiles = { ...(persisted.printerProfiles || {}) };
  const mergedMetadata = { ...(persisted.printerMetadata || {}) };
  const now = new Date().toISOString();
  for (const [id, profile] of Object.entries<any>(mergedProfiles)) {
    mergedProfiles[id] = normalizeProfile(profile, now);
    mergedMetadata[id] = {
      ...(mergedMetadata[id] || { printerId: id }),
      printerId: id,
      model: mergedProfiles[id].model,
      recommendation: createPrinterRecommendation(
        null,
        mergedProfiles[id],
        mergedMetadata[id],
      ),
    } as PrinterMetadata;
  }

  const savedBluetoothPrinters = normalizeSavedBluetooth(
    persisted.savedBluetoothPrinters,
  );
  const discoveryTimeout =
    typeof persisted.discoveryTimeout === "number" &&
      Number.isFinite(persisted.discoveryTimeout)
      ? Math.min(120_000, Math.max(3_000, persisted.discoveryTimeout))
      : 10_000;
  const fromSaved = rebuildDiscoveredFromSavedBluetooth(
    savedBluetoothPrinters,
    bluetoothInterfaceType,
  );

  let printers: PrinterCollections = { star: [], epson: [] };
  const connectedIds = Array.isArray(persisted.connectedPrinterIds)
    ? persisted.connectedPrinterIds
    : [];
  const persistedPrinters = persisted.printers || {};
  for (const provider of ["star", "epson"] as const) {
    const entries = Array.isArray(persistedPrinters[provider])
      ? persistedPrinters[provider]
      : [];
    for (const rawEntry of entries) {
      const rawPrinter = {
        ...(rawEntry.printer || {}),
        provider,
        zorgoPrinterId: rawEntry.id,
        connectionSettings: {
          ...(rawEntry.printer?.connectionSettings || {}),
          identifier:
            rawEntry.nativeId ||
            rawEntry.printer?.connectionSettings?.identifier ||
            "",
          type:
            rawEntry.interfaceType || rawEntry.printer?.connectionSettings?.type,
        },
      } as PrinterDevice;
      const entry = createEntryFromDevice(
        rawPrinter,
        printers,
        mergedAssignments,
        mergedRouting,
        mergedProfiles,
        mergedMetadata,
        connectedIds,
      );
      const id = rawEntry.id || entry.id;
      const profile = normalizeProfile(rawEntry.profile || entry.profile, now);
      const metadata = {
        ...(rawEntry.metadata || entry.metadata),
        printerId: id,
        recommendation: createPrinterRecommendation(
          rawPrinter,
          profile,
          rawEntry.metadata || entry.metadata,
        ),
      } as PrinterMetadata;
      printers = upsertCollectionEntry(printers, {
        ...entry,
        id,
        profile,
        metadata,
        roles: Array.isArray(rawEntry.roles)
          ? rawEntry.roles.filter(
            (role: unknown): role is PrinterRole =>
              role === "register" || role === "kitchen",
          )
          : entry.roles,
        acceptsAutoPrint:
          typeof rawEntry.acceptsAutoPrint === "boolean"
            ? rawEntry.acceptsAutoPrint
            : entry.acceptsAutoPrint,
        acceptsManualPrint:
          typeof rawEntry.acceptsManualPrint === "boolean"
            ? rawEntry.acceptsManualPrint
            : entry.acceptsManualPrint,
        connected:
          typeof rawEntry.connected === "boolean"
            ? rawEntry.connected
            : entry.connected,
      });
    }
  }

  for (const printer of fromSaved) {
    printers = upsertCollectionEntry(
      printers,
      createEntryFromDevice(
        { ...(printer as PrinterDevice), provider: "star" },
        printers,
        mergedAssignments,
        mergedRouting,
        mergedProfiles,
        mergedMetadata,
        connectedIds,
      ),
    );
  }

  return {
    ...currentState,
    ...persisted,
    printers,
    ...derivePrinterCompatState(printers),
    savedBluetoothPrinters,
    discoveryTimeout,
  };
}

