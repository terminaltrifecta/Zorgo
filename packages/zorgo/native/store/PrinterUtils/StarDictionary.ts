
type PrinterProfile = {
    dpi: number;
    printableWidthMm: number;
    printableWidthPx: number; // for actionPrintImage / graphic mode
    note?: string;
};

export const STAR_PRINTER_PROFILES: Record<string, PrinterProfile> = {
    // --- TSP100 series (all 80mm paper, 72mm printable) ---
    TSP100IV: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100IV_SK: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100IIIW: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100IIILAN: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100IIIBI: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100IIIU: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100IIU_Plus: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100LAN: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP100ECO: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },

    // --- mC-Print3 (80mm paper) ---
    mC_Print3: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },

    // --- mC-Print2 / mPOP (58mm paper) ---
    mC_Print2: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384 },
    mPOP: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384 },

    // --- mC-Label3 (80mm label) ---
    mC_Label3: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },

    // --- mC-Label2 (58mm label) ---
    mC_Label2: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384 },

    // --- TSP650II / TSP700II (80mm paper) ---
    TSP650II: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },
    TSP700II: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },

    // --- TSP800II (112mm paper, 104mm printable) ---
    // Source: Star EMEA + product specs confirm 104mm / 4" print width at 203dpi
    // 104mm * (203/25.4) = 831.5 → 832px
    TSP800II: { dpi: 203, printableWidthMm: 104, printableWidthPx: 832 },

    // --- BSC10II (80mm paper) ---
    BSC10II: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 },

    // --- SP700 (dot matrix, 76mm — not image-based, included for completeness) ---
    SP700: { dpi: 60, printableWidthMm: 76, printableWidthPx: 179, note: 'dot matrix; graphic dpi is ~60x72, not 203. Image quality will be coarse.' },

    // --- SM mobile series ---
    SM_S210i: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384 }, // 58mm paper
    SM_S230i: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384 }, // 58mm paper
    SM_T300: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 }, // 80mm paper
    SM_T300i: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 }, // 80mm paper
    SM_T400i: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 }, // 80mm paper
    SM_L200: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384 }, // 58mm paper
    SM_L300: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576 }, // 80mm paper

    // --- SK1/SK5 label series ---
    // Paper width varies by roll config; these are the common defaults per SDK samples
    SK1_2xx: { dpi: 203, printableWidthMm: 48, printableWidthPx: 384, note: 'paper-width dependent' },
    SK1_3xx: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576, note: 'paper-width dependent' },
    SK1_4x: { dpi: 203, printableWidthMm: 104, printableWidthPx: 832, note: 'paper-width dependent' },
    SK5_3x: { dpi: 203, printableWidthMm: 72, printableWidthPx: 576, note: 'paper-width dependent' },
};

export function getPrinterProfile(model: string): PrinterProfile | null {
    return STAR_PRINTER_PROFILES[model] ?? null;
}

// Convenience: derive px from mm at runtime if you ever need it
export function mmToPx(mm: number, dpi = 203): number {
    return Math.round(mm * (dpi / 25.4));
}