import type { PrinterInfo, PrinterInfo as PrinterInfoFields } from "../../../universal/interfaces";
import { ReceiptType } from "../../../universal/schemas";
import { Printer as EpsonSdkDevice, PrinterGetSettingsType } from "react-native-esc-pos-printer";
import { Platform } from "react-native";
import {
    InterfaceType,
    StarConnectionSettings,
    StarIO10InUseError,
    StarPrinter as StarSdkPrinter,
    StarXpandCommand,
} from "react-native-star-io10";
import { ensureAndroidBlePermissions } from "../../utils/androidBlePermissions";
import { getPrinterProfile, mmToPx, STAR_PRINTER_PROFILES } from "./StarDictionary";

interface AsyncResult { success: boolean; error?: any; }

// Per-printer serial mutex: ensures only one withPrinter call runs at a time
const starPrinterMutexes = new Map<string, Promise<void>>();

// Delay helper — gives the printer's port time to release between back-to-back open/close cycles
function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Star's SDK throws this specific error when open() is called before the port from a
// previous session has released (see CHANGELOG: StarIO10InUseError). Retrying on that
// exact error is a real signal from the vendor, not a guess — unlike the flat delay()
// above, which stays as a first line of defense but isn't guaranteed sufficient on its own.
const OPEN_RETRY_DELAYS_MS = [100, 300, 600];

// Exported for a unit test on the retry decision itself (see Printer.test.ts) —
// the rest of this file is a real hardware SDK boundary that can't be meaningfully
// unit-tested without a printer, per the warning at the top of PrinterStore.ts.
export async function openWithRetry(printer: StarSdkPrinter): Promise<void> {
    for (let attempt = 0; ; attempt++) {
        try {
            await printer.open();
            return;
        } catch (error) {
            if (!(error instanceof StarIO10InUseError) || attempt >= OPEN_RETRY_DELAYS_MS.length) {
                throw error;
            }
            console.warn(`[StarPrinter] open() found port still in use, retrying in ${OPEN_RETRY_DELAYS_MS[attempt]}ms`);
            await delay(OPEN_RETRY_DELAYS_MS[attempt]);
        }
    }
}

// Maps the string stored in PrinterInfo back to the InterfaceType enum.
// The Star SDK requires the actual enum value, not a plain string.
function resolveInterfaceType(raw: unknown): InterfaceType {
    switch (String(raw)) {
        case "Bluetooth": return InterfaceType.Bluetooth;
        case "BluetoothLE": return InterfaceType.BluetoothLE;
        case "Usb": return InterfaceType.Usb;
        case "Lan":
        default: return InterfaceType.Lan;
    }
}

export function createDefaultPrinterInfo(model?: string): PrinterInfo {
    const profile = model ? getPrinterProfile(model) : null;
    return {
        effectDiffussion: { name: "effectDiffussion", type: "boolean", value: null },
        acceptsAutoPrint: { name: "acceptsAutoPrint", type: "boolean", value: true },
        acceptsManualPrint: { name: "acceptsManualPrint", type: "boolean", value: true },
        receiptType: { name: "receiptType", type: "select", value: "kitchen", options: [...ReceiptType.options] },
        isConnnected: { name: "isConnnected", type: "boolean", value: false },
        dpi: { name: "dpi", type: "number", value: profile?.printableWidthPx ?? 576, min: 100, max: profile?.printableWidthPx ?? 832, step: 8 },
        verticalScale: { name: "verticalScale", type: "number", value: 1, min: 0.1, max: 10, step: 0.1 },
        threshold: { name: "threshold", type: "number", value: 0.5, min: 0, max: 1, step: 0.1 },
        acceptedCategoryIds: { name: "acceptedCategoryIds", type: "number_array", value: [] },
        interfaceType: { name: "interfaceType", type: "readonly", value: "LAN" },
        model: { name: "model", type: "readonly", value: "" },
        status: { name: "status", type: "readonly", value: "disconnected" },
        error: { name: "error", type: "readonly", value: null },
    };
}

abstract class PrinterDevice {
    public info: PrinterInfo;
    constructor(
        public id: string,
        public name: string,
        public provider: "star" | "epson",
        info: Partial<PrinterInfo> = {},
        public callableObject: unknown
    ) {
        const model = info.model?.value ? String(info.model.value) : undefined;
        this.info = { ...createDefaultPrinterInfo(model), ...info };
    }

    protected abstract onConnect(): Promise<void>;
    protected abstract onDisconnect(): Promise<void>;
    protected abstract onPrint(uri: string): Promise<void>;
    protected abstract onGetDeviceStatus(): Promise<void>;
    protected abstract onGetPaperWidth(): Promise<any>;
    protected abstract onGetPrintDensity(): Promise<any>;
    protected abstract onOpenCashRegister(): Promise<void>;

    private async _attemptAction(
        action: () => Promise<unknown>,
        onSuccess: () => void,
        onError: (error: any) => void
    ): Promise<AsyncResult> {
        try {
            await action();
            onSuccess?.();
            return { success: true };
        } catch (error) {
            onError?.(error);
            return { success: false, error };
        }
    }

    async connect(): Promise<AsyncResult> {
        return this._attemptAction(
            () => this.onConnect(),
            () => { this.info.isConnnected.value = true; },
            (error) => { console.error("connect failed", error); this.info.isConnnected.value = false; }
        );
    }

    async disconnect(): Promise<AsyncResult> {
        return this._attemptAction(
            () => this.onDisconnect(),
            () => { this.info.isConnnected.value = false; },
            (error) => { console.error("disconnect failed", error); }
        );
    }

    async print(uri: string): Promise<AsyncResult> {
        console.log("[printer-device] print requested", {
            printerId: this.id,
            name: this.name,
            provider: this.provider,
            uri,
        });
        return this._attemptAction(
            () => this.onPrint(uri),
            () => {
                console.log("[printer-device] print succeeded", {
                    printerId: this.id,
                    provider: this.provider,
                    uri,
                });
            },
            (error) => {
                console.error("[printer-device] print failed", {
                    printerId: this.id,
                    provider: this.provider,
                    uri,
                    error,
                });
            }
        );
    }

    async getPaperWidth(): Promise<AsyncResult> {
        return this._attemptAction(
            () => this.onGetPaperWidth(),
            () => { },
            (error) => { console.error("get paper width failed", error); }
        );
    }

    async getPrintDensity(): Promise<AsyncResult> {
        return this._attemptAction(
            () => this.onGetPrintDensity(),
            () => { },
            (error) => { console.error("get print density failed", error); }
        );
    }

    async getDeviceStatus(): Promise<AsyncResult> {
        return this._attemptAction(
            () => this.onGetDeviceStatus(),
            () => { },
            (error) => { console.error("get device status failed", error); }
        );
    }

    async openCashRegister(): Promise<AsyncResult> {
        return this._attemptAction(
            () => this.onOpenCashRegister(),
            () => { },
            (error) => { console.error("open cash register failed", error); }
        );
    }

    setDPI(dpi: number): void { this.info.dpi.value = dpi; }
    setVerticalScale(scale: number): void { this.info.verticalScale.value = scale; }
    setThreshold(threshold: number): void { this.info.threshold.value = threshold; }
    setReceiptType(type: "customer" | "kitchen" | "merchant"): void {
        this.info.receiptType.value = type;
    }
    setAutoPrint(enabled: boolean): void { this.info.acceptsAutoPrint.value = enabled; }
    setManualPrint(enabled: boolean): void { this.info.acceptsManualPrint.value = enabled; }
    canAcceptCategory(categoryId: number): boolean {
        if (!this.info.acceptedCategoryIds) return true;
        return this.info.acceptedCategoryIds.value.includes(categoryId);
    }
    setAcceptedCategories(categoryIds: number[] | undefined): void {
        this.info.acceptedCategoryIds.value = categoryIds;
    }
}

export class EpsonPrinter extends PrinterDevice {
    constructor(id: string, name: string, callableObject: EpsonSdkDevice, info: Partial<PrinterInfoFields> = {}) {
        super(id, name, "epson", info, callableObject);
    }
    protected async onConnect(): Promise<void> { await (this.callableObject as EpsonSdkDevice).connect(); }
    protected async onDisconnect(): Promise<void> { await (this.callableObject as EpsonSdkDevice).disconnect(); }
    protected async onPrint(uri: string): Promise<void> {
        console.log("[epson-printer] onPrint start", {
            printerId: this.id,
            uri,
        });

        const paperWidth = await (this.callableObject as EpsonSdkDevice).getPrinterSetting(PrinterGetSettingsType.PRINTER_SETTING_PAPERWIDTH);
        const printableWidth = Math.round(paperWidth.value * (575 / 80));


        await (this.callableObject as EpsonSdkDevice).clearCommandBuffer();
        await (this.callableObject as EpsonSdkDevice).addImage({ source: { uri }, width: printableWidth });
        await (this.callableObject as EpsonSdkDevice).addCut();
        await (this.callableObject as EpsonSdkDevice).sendData();
        console.log("[epson-printer] onPrint complete", {
            printerId: this.id,
            uri,
            printableWidth,
        });
    }
    protected async onGetPaperWidth(): Promise<any> {
        return (this.callableObject as EpsonSdkDevice).getPrinterSetting(PrinterGetSettingsType.PRINTER_SETTING_PAPERWIDTH);
    }
    protected async onGetPrintDensity(): Promise<any> {
        return (this.callableObject as EpsonSdkDevice).getPrinterSetting(PrinterGetSettingsType.PRINTER_SETTING_PRINTDENSITY);
    }
    protected async onGetDeviceStatus(): Promise<void> {
        const status = await (this.callableObject as EpsonSdkDevice).getStatus();
        const problems: string[] = [];
        if (status.online.status !== "TRUE") problems.push(`offline (${status.online.status})`);
        if (status.errorStatus.status !== "NO_ERR") problems.push(`error status: ${status.errorStatus.status}`);
        if (status.coverOpen.status === "TRUE") problems.push("cover open");
        if (status.paper.status === "PAPER_EMPTY") problems.push("out of paper");
        if (problems.length > 0) {
            throw new Error(`Printer reported a problem: ${problems.join(", ")}`);
        }
    }
    protected async onOpenCashRegister(): Promise<void> {
        console.log("not yet implemented for epson");
    }
}

export class StarPrinter extends PrinterDevice {
    // Stores only the connection coordinates — not the discovered StarPrinter object itself,
    // which is ephemeral and should not be held past the discovery lifecycle.
    private readonly _identifier: string;
    private readonly _interfaceType: InterfaceType;

    constructor(id: string, name: string, callableObject: StarSdkPrinter, info: Partial<PrinterInfoFields> = {}) {
        super(id, name, "star", info, callableObject);
        this._identifier = callableObject.connectionSettings.identifier;
        // Store the live enum value directly from the SDK object at construction time.
        // Do NOT use String() here — the SDK needs the actual enum.
        this._interfaceType = callableObject.connectionSettings.interfaceType as InterfaceType;
    }


    private async withPrinter<T>(fn: (printer: StarSdkPrinter) => Promise<T>): Promise<T> {
        await this.ensureBluetoothPermissions();

        const mutexId = this._identifier || this.id || "star";
        const previous = starPrinterMutexes.get(mutexId) ?? Promise.resolve();
        let releaseMutex: () => void = () => { };
        const current = new Promise<void>((resolve) => {
            releaseMutex = resolve;
        });
        starPrinterMutexes.set(mutexId, current);
        await previous;

        try {
            const settings = new StarConnectionSettings();
            settings.interfaceType = this._interfaceType;
            settings.identifier = this._identifier;
            settings.autoSwitchInterface = false;

            const printer = new StarSdkPrinter(settings);
            console.log("[StarPrinter] opening", this._identifier, this._interfaceType);

            try {
                await openWithRetry(printer);
                return await fn(printer);
            } finally {
                // Always attempt close, but don't let close failure prevent dispose.
                try { await printer.close(); } catch (e) { console.warn("[StarPrinter] close failed:", e); }
                try { await printer.dispose(); } catch (e) { console.warn("[StarPrinter] dispose failed:", e); }
                // Small delay to let the printer-side port fully release before the
                // next potential open() call — avoids "open failed" on rapid retries.
                await delay(150);
            }
        } finally {
            releaseMutex();
            if (starPrinterMutexes.get(mutexId) === current) {
                starPrinterMutexes.delete(mutexId);
            }
        }
    }

    private async ensureBluetoothPermissions(): Promise<void> {
        if (Platform.OS !== "android") return;
        const usesBluetooth =
            this._interfaceType === InterfaceType.Bluetooth ||
            this._interfaceType === InterfaceType.BluetoothLE;
        if (!usesBluetooth) return;
        const granted = await ensureAndroidBlePermissions();
        if (!granted) {
            throw new Error("Bluetooth permissions are required for Star printer operations.");
        }
    }

    // connect() just validates the printer is reachable. No port is held after this.
    protected async onConnect(): Promise<void> {
        await this.withPrinter(async (printer) => {
            const status = await printer.getStatus();
            console.log("[StarPrinter] connect status:", status);
        });
    }

    protected async onDisconnect(): Promise<void> {
        // Stateless — nothing to disconnect since we don't hold a persistent connection.
    }

    protected async onPrint(uri: string): Promise<void> {
        console.log("[star-printer] onPrint start", {
            printerId: this.id,
            identifier: this._identifier,
            uri,
        });

        await this.withPrinter(async (printer) => {

            const width = Math.round(Number(this.info.dpi.value));
            if (!Number.isFinite(width) || width <= 0) {
                throw new Error(`Invalid Star print width: ${this.info.dpi.value}`);
            }

            const imageParam = new StarXpandCommand.Printer.ImageParameter(uri, width);



            // build command
            const builder = new StarXpandCommand.StarXpandCommandBuilder();
            builder.addDocument(
                new StarXpandCommand.DocumentBuilder().addPrinter(
                    new StarXpandCommand.PrinterBuilder()
                        .styleAlignment(StarXpandCommand.Printer.Alignment.Center)
                        .actionPrintImage(imageParam)
                        .actionFeedLine(2)
                        .actionCut(StarXpandCommand.Printer.CutType.Partial)
                )
            );
            const commands = await builder.getCommands();
            await printer.print(commands);
            console.log("[star-printer] onPrint complete", {
                printerId: this.id,
                identifier: this._identifier,
                uri,
            });
        });
    }

    protected async onGetPaperWidth(): Promise<any> {
        return this.withPrinter(async (printer) => {
            const status = await printer.getStatus();
            return status.detail?.detectedPaperWidth;
        });
    }

    protected async onGetPrintDensity(): Promise<any> { return null; }

    protected async onGetDeviceStatus(): Promise<void> {
        const status = await this.withPrinter(async (printer) => printer.getStatus());
        const problems: string[] = [];
        if (status.hasError) problems.push("hardware error");
        if (status.coverOpen) problems.push("cover open");
        if (status.paperEmpty) problems.push("out of paper");
        if (problems.length > 0) {
            throw new Error(`Printer reported a problem: ${problems.join(", ")}`);
        }
    }
    protected async onOpenCashRegister(): Promise<void> {

        await this.withPrinter(async (printer) => {

            const builder = new StarXpandCommand.StarXpandCommandBuilder();
            builder.addDocument(
                new StarXpandCommand.DocumentBuilder().addDrawer(
                    new StarXpandCommand.DrawerBuilder().actionOpen(
                        new StarXpandCommand.Drawer.OpenParameter().setChannel(
                            StarXpandCommand.Drawer.Channel.No1,
                        ),
                    ),
                ),
            );

            const commands = await builder.getCommands();
            await printer.print(commands);

        });

    }
}

export type Printer = PrinterDevice;