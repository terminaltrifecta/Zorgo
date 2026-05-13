import type {
  PrinterDevice,
  PrinterMetadata,
  PrinterPaperPreset,
  PrinterProfile,
  PrinterRecommendation,
} from "./types";

export const DEFAULT_PRINTABLE_WIDTH_MM = 72;
export const DEFAULT_PROFILE_DPI = 203;
export const DEFAULT_PRINT_THRESHOLD = 127;

/*
functions and information for saving data about what a printer is supposed to do
sets and stores printer individual print size, dpi, role etc.
*/

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function inferDpiFromModel(model?: string): number {
  if (!model) return DEFAULT_PROFILE_DPI;
  const normalized = model.toUpperCase();
  if (normalized.includes("TSP847")) return 300;
  if (normalized.includes("TSP700II")) return 180;
  return 203;
}

export function getPresetWidthMm(preset: PrinterPaperPreset): number {
  switch (preset) {
    case "58mm":
      return 48;
    case "80mm":
      return 72;
    case "104mm":
      return 104;
    default:
      return DEFAULT_PRINTABLE_WIDTH_MM;
  }
}

export function getPreviewWidthPxForPrintableWidth(widthMm: number): number {
  if (widthMm >= 96) return 440;
  if (widthMm <= 52) return 220;
  return 320;
}

export function inferPaperPreset(
  model?: string,
  detectedPaperWidth?: number,
): PrinterPaperPreset {
  const widthHint =
    typeof detectedPaperWidth === "number" ? detectedPaperWidth : undefined;
  if (widthHint != null) {
    if (widthHint >= 96) return "104mm";
    if (widthHint <= 52) return "58mm";
    return "80mm";
  }
  const normalized = String(model || "").toUpperCase();
  if (
    normalized.includes("MC-PRINT2") ||
    normalized.includes("MCP20") ||
    normalized.includes("MCP21") ||
    normalized.includes("MPOP") ||
    normalized.includes("SM-S210") ||
    normalized.includes("SM-S230")
  ) {
    return "58mm";
  }
  if (normalized.includes("SM-T400")) return "104mm";
  return "80mm";
}

export function getDefaultProfile(
  printer?: PrinterDevice | null,
  fallbackWidth?: number,
): PrinterProfile {
  const model = printer?.information?.model;
  const paperPreset = inferPaperPreset(model);
  const printableWidthMm = getPresetWidthMm(paperPreset);
  return {
    dpi: inferDpiFromModel(model),
    previewWidthPx:
      fallbackWidth ?? getPreviewWidthPxForPrintableWidth(printableWidthMm),
    printableWidthMm,
    verticalScale: 1,
    threshold: DEFAULT_PRINT_THRESHOLD,
    effectDiffusion: true,
    paperPreset,
    model,
    updatedAt: new Date().toISOString(),
  };
}

export function createPrinterRecommendation(
  printer: PrinterDevice | null | undefined,
  existingProfile?: Partial<PrinterProfile>,
  metadata?: Partial<PrinterMetadata>,
): PrinterRecommendation {
  const recommendedPreset = inferPaperPreset(
    printer?.information?.model || existingProfile?.model,
    metadata?.detectedPaperWidth,
  );
  const printableWidthMm =
    typeof metadata?.detectedPaperWidth === "number"
      ? metadata.detectedPaperWidth
      : getPresetWidthMm(recommendedPreset);
  const dpi = inferDpiFromModel(
    printer?.information?.model || existingProfile?.model,
  );
  const previewWidthPx =
    existingProfile?.previewWidthPx ||
    getPreviewWidthPxForPrintableWidth(printableWidthMm);
  const verticalScale = existingProfile?.verticalScale ?? 1;
  const threshold = DEFAULT_PRINT_THRESHOLD;
  const effectDiffusion = true;
  const effectiveImageWidthDots = Math.round((printableWidthMm / 25.4) * dpi);

  let reason = "Recommended from printer model defaults.";
  if (typeof metadata?.detectedPaperWidth === "number") {
    reason = `Recommended from detected paper width (${metadata.detectedPaperWidth}mm).`;
  }

  return {
    paperPreset: recommendedPreset,
    printableWidthMm,
    previewWidthPx,
    dpi,
    verticalScale,
    threshold,
    effectDiffusion,
    effectiveImageWidthDots,
    reason,
  };
}

export function normalizeProfile(
  profile: Partial<PrinterProfile> & Record<string, unknown>,
  now = new Date().toISOString(),
): PrinterProfile {
  const printableWidthMm = Number(
    profile?.printableWidthMm ??
    profile?.widthMm ??
    DEFAULT_PRINTABLE_WIDTH_MM,
  );
  const legacyScale = Number(profile?.imageScale ?? 1);
  const dpi = Math.max(
    1,
    Math.round(Number(profile?.dpi ?? DEFAULT_PROFILE_DPI) * legacyScale),
  );
  const previewWidthPx = Number(
    profile?.previewWidthPx ??
    profile?.receiptWidth ??
    getPreviewWidthPxForPrintableWidth(printableWidthMm),
  );

  return {
    dpi,
    previewWidthPx,
    printableWidthMm,
    verticalScale: Number(profile?.verticalScale ?? 1),
    threshold: Number(profile?.threshold ?? DEFAULT_PRINT_THRESHOLD),
    effectDiffusion:
      typeof profile?.effectDiffusion === "boolean"
        ? profile.effectDiffusion
        : true,
    paperPreset:
      profile?.paperPreset || inferPaperPreset(profile?.model, printableWidthMm),
    model: profile?.model,
    updatedAt: profile?.updatedAt || now,
  };
}
