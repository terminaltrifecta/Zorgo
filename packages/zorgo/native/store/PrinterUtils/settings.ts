import useLogStore from "../../../universal/store/LogStore";
import {
  clamp,
  createPrinterRecommendation,
  getDefaultProfile,
  getPresetWidthMm,
  inferPaperPreset,
} from "./profiles";
import { getPrinterId } from "./routing";
import type {
  PrinterDevice,
  PrinterProfile,
  PrinterRole,
  PrinterRouting,
  PrintState,
  StarPrinter,
} from "./types";

type SetPrintState = (partial: Partial<PrintState>) => void;

export function setPrinterRoutingEnabledAction(
  get: () => PrintState,
  set: SetPrintState,
  key: keyof PrinterRouting,
  printerId: string,
  enabled: boolean,
): void {
  const currentIds = new Set(get().printerRouting[key]);
  if (enabled) currentIds.add(printerId);
  else currentIds.delete(printerId);
  set({
    printerRouting: { ...get().printerRouting, [key]: [...currentIds] },
  });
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
  const recommendation = get().printerMetadata[printerId]?.recommendation;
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
  printerOrId: StarPrinter | string,
  role: PrinterRole,
): void {
  const printerId =
    typeof printerOrId === "string" ? printerOrId : getPrinterId(printerOrId);
  if (!printerId) return;
  const current = get().printerAssignments;
  const roleSet = new Set(current[role] || []);
  if (roleSet.has(printerId)) roleSet.delete(printerId);
  else roleSet.add(printerId);
  set({ printerAssignments: { ...current, [role]: [...roleSet] } });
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
      ? get().discoveredPrinters.find((p: any) => getPrinterId(p) === printerId)
      : printerOrId;
  const current = get().printerProfiles[printerId] || getDefaultProfile(printer);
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
  const nextMetadata = {
    ...get().printerMetadata,
    [printerId]: {
      ...(get().printerMetadata[printerId] || { printerId }),
      recommendation: createPrinterRecommendation(
        printer,
        nextProfile,
        get().printerMetadata[printerId],
      ),
    },
  };
  set({
    printerProfiles: {
      ...get().printerProfiles,
      [printerId]: nextProfile,
    },
    printerMetadata: nextMetadata,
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
  const registerSet = new Set(get().printerAssignments.register);
  const kitchenSet = new Set(get().printerAssignments.kitchen);
  if (roles.includes("register")) registerSet.add(printerId);
  else registerSet.delete(printerId);
  if (roles.includes("kitchen")) kitchenSet.add(printerId);
  else kitchenSet.delete(printerId);
  set({
    printerAssignments: {
      register: [...registerSet],
      kitchen: [...kitchenSet],
    },
  });
}
