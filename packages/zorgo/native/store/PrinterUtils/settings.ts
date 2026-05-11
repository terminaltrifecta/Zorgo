import useLogStore from "../../../universal/store/LogStore";
import {
  clamp,
  createPrinterRecommendation,
  getDefaultProfile,
  getPresetWidthMm,
  inferPaperPreset,
} from "./profiles";
import { getPrinterId } from "./routing";
import { derivePrinterCompatState, findPrinterEntry } from "./routing";
import type {
  PrinterDevice,
  PrinterProfile,
  PrinterRole,
  PrinterRouting,
  PrintState,
  ProviderPrinterEntry,
} from "./types";

type SetPrintState = (partial: Partial<PrintState>) => void;

/*
file holds actions you perform on a printer in terms of its profile
pretty much just updates the store
 */


function updatePrinterEntry(
  get: () => PrintState,
  set: SetPrintState,
  printerId: string,
  patch: Partial<PrintState["printers"]["star"][number]>,
): void {
  const printers = get().printers;
  const update = (entry: ProviderPrinterEntry) =>
    entry.id === printerId ? { ...entry, ...patch } : entry;
  const nextPrinters = {
    star: printers.star.map(update),
    epson: printers.epson.map(update),
  };
  set({ printers: nextPrinters, ...derivePrinterCompatState(nextPrinters) });
}

export function setPrinterRoutingEnabledAction(
  get: () => PrintState,
  set: SetPrintState,
  key: keyof PrinterRouting,
  printerId: string,
  enabled: boolean,
): void {
  const flag =
    key === "autoPrintPrinterIds" ? "acceptsAutoPrint" : "acceptsManualPrint";
  updatePrinterEntry(get, set, printerId, { [flag]: enabled });
  useLogStore
    .getState()
    .info(
      `[PrinterStore] ${key} ${enabled ? "enabled" : "disabled"} for ${printerId}`,
    );
}

export function applyPrinterRecommendationAction(
  get: () => PrintState,
  printerId: string,
): void {
  const recommendation = findPrinterEntry(get().printers, printerId)?.metadata
    .recommendation;
  if (!recommendation) return;
  get().setPrinterProfile(printerId, {
    paperPreset: recommendation.paperPreset,
    printableWidthMm: recommendation.printableWidthMm,
    previewWidthPx: recommendation.previewWidthPx,
    dpi: recommendation.dpi,
    verticalScale: recommendation.verticalScale,
    threshold: recommendation.threshold,
    effectDiffusion: recommendation.effectDiffusion,
  });
  useLogStore
    .getState()
    .info(`[PrinterStore] Applied recommendation for printer ${printerId}`);
}

export function togglePrinterRoleAssignmentAction(
  get: () => PrintState,
  set: SetPrintState,
  printerOrId: PrinterDevice | string,
  role: PrinterRole,
): void {
  const printerId =
    typeof printerOrId === "string" ? printerOrId : getPrinterId(printerOrId);
  if (!printerId) return;
  const entry = findPrinterEntry(get().printers, printerId);
  if (!entry) return;
  const roleSet = new Set(entry.roles);
  if (roleSet.has(role)) roleSet.delete(role);
  else roleSet.add(role);
  updatePrinterEntry(get, set, printerId, { roles: [...roleSet] });
}

export function setPrinterProfileAction(
  get: () => PrintState,
  set: SetPrintState,
  printerOrId: PrinterDevice | string,
  patch: Partial<PrinterProfile>,
): void {
  const printerId =
    typeof printerOrId === "string" ? printerOrId : getPrinterId(printerOrId);
  if (!printerId) return;
  const printer =
    typeof printerOrId === "string"
      ? findPrinterEntry(get().printers, printerId)?.printer
      : printerOrId;
  const entry = findPrinterEntry(get().printers, printerId);
  const current = entry?.profile || getDefaultProfile(printer);
  const nextProfile = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  nextProfile.verticalScale = clamp(
    Number(nextProfile.verticalScale ?? 1),
    0.7,
    1.4,
  );
  if (
    patch.paperPreset &&
    patch.paperPreset !== "custom" &&
    patch.printableWidthMm == null
  ) {
    nextProfile.printableWidthMm = getPresetWidthMm(patch.paperPreset);
  }
  if (patch.printableWidthMm != null && patch.paperPreset == null) {
    nextProfile.paperPreset = inferPaperPreset(undefined, patch.printableWidthMm);
  }
  const metadata = {
    ...(entry?.metadata || { printerId }),
    recommendation: createPrinterRecommendation(
      printer,
      nextProfile,
      entry?.metadata,
    ),
  };
  updatePrinterEntry(get, set, printerId, {
    profile: nextProfile,
    metadata,
  });
  useLogStore
    .getState()
    .info(`[PrinterStore] Updated printer profile for ${printerId}`);
}

export function setPrinterRolesForIdAction(
  get: () => PrintState,
  set: SetPrintState,
  printerId: string,
  roles: PrinterRole[],
): void {
  updatePrinterEntry(get, set, printerId, { roles });
}
