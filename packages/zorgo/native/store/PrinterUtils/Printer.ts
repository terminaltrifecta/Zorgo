import type { PrinterInfo, PrinterInfo as PrinterInfoFields } from "../../../universal/interfaces";
import { Printer as EpsonSdkDevice, PrinterGetSettingsType } from "react-native-esc-pos-printer";
import {
    StarConnectionSettings,
    StarPrinter as StarSdkPrinter,
    StarXpandCommand,
} from "react-native-star-io10";
interface AsyncResult { success: boolean; error?: any; }

function createDefaultPrinterInfo(): PrinterInfo {
    return {
        effectDiffussion: { name: "effectDiffussion", type: "boolean", value: null },
        acceptsAutoPrint: { name: "acceptsAutoPrint", type: "boolean", value: true },
        acceptsManualPrint: { name: "acceptsManualPrint", type: "boolean", value: true },
        isRegisterPrinter: { name: "isRegisterPrinter", type: "boolean", value: false },
        isKitchenPrinter: { name: "isKitchenPrinter", type: "boolean", value: true },
        isConnnected: { name: "isConnnected", type: "boolean", value: false },
        dpi: { name: "dpi", type: "number", value: 300, min: 10, max: 1000, step: 10 },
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
    public info: PrinterInfo
    constructor(
        public id: string,
        public name: string,
        public provider: "star" | "epson",
        info: Partial<PrinterInfo> = {},
        public callableObject: unknown  // object on which actions will be called

    ) {
        // allowing us to optionally set data, but provide defaults for the rest
        this.info = { ...createDefaultPrinterInfo(), ...info }
    }
    /*
    functions that go here are functions whose bodies
    must be defined by each vendor's own sdk.
    */


    protected abstract onConnect(): Promise<void>;
    protected abstract onDisconnect(): Promise<void>;
    protected abstract onPrint(uri: string): Promise<void>;
    protected abstract onGetDeviceStatus(): Promise<void>;
    protected abstract onGetPaperWidth(): Promise<any>;
    protected abstract onGetPrintDensity(): Promise<any>;

    // for normalizing async actions and helping ui to interpret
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
            return {
                success: false,
                error: error
            };
        }
    }

    /*
    these async functions are the bridge between interal class functions and zustand
    the results are normalized in a way that is easy to use for ui. make sure
    if you add more required methods above, you add the appropriate normalization below
    */

    async connect(): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onConnect(),
            () => { this.info.isConnnected.value = true; },
            (error) => {
                console.error("connect failed", error); this.info.isConnnected.value = false;
            }
        );
    }

    async disconnect(): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onDisconnect(),
            () => { this.info.isConnnected.value = false; },
            (error) => {
                console.error("disconnect failed", error);
            }
        );
    }

    async print(uri: string): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onPrint(uri),
            () => { /* do nothing */ },
            (error) => {
                console.error("print failed", error);
            }
        );
    }

    async getPaperWidth(): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onGetPaperWidth(),
            () => { /* do nothing */ },
            (error) => {
                console.error("get paper width failed", error);

            }
        );
    }

    async getPrintDensity(): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onGetPrintDensity(),
            () => { /* do nothing */ },
            (error) => {
                console.error("get print density failed", error);

            }
        );
    }


    async getDeviceStatus(): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onGetDeviceStatus(),
            () => { /* do nothing */ },
            (error) => {
                console.error("get device status failed", error);
            }
        );
    }

    /*
    these are setter functions for internal data, like dpi
    */

    setDPI(dpi: number): void {
        this.info.dpi.value = dpi;
    }

    setVerticalScale(scale: number): void {
        this.info.verticalScale.value = scale;
    }

    setThreshold(threshold: number): void {
        this.info.threshold.value = threshold;

    }

    setRole(role: "register" | "kitchen", enabled: boolean): void {
        if (role === "register") {
            this.info.isRegisterPrinter.value = enabled;
        } else {
            this.info.isKitchenPrinter.value = enabled;
        }
    }

    setAutoPrint(enabled: boolean): void {
        this.info.acceptsAutoPrint.value = enabled;
    }

    setManualPrint(enabled: boolean): void {
        this.info.acceptsManualPrint.value = enabled;
    }

    canAcceptCategory(categoryId: number): boolean {
        if (!this.info.acceptedCategoryIds) return true;
        return this.info.acceptedCategoryIds.value.includes(categoryId);
    }

    setAcceptedCategories(categoryIds: number[] | undefined): void {
        this.info.acceptedCategoryIds.value = categoryIds;
    }
}


// make this let user set stuff
export class EpsonPrinter extends PrinterDevice {
    constructor(id: string, name: string, callableObject: EpsonSdkDevice, info: Partial<PrinterInfoFields> = {}) {
        super(id, name, "epson", info, callableObject);
    }

    protected async onConnect(): Promise<void> {
        await (this.callableObject as EpsonSdkDevice).connect();
    }

    protected async onDisconnect(): Promise<void> {
        await (this.callableObject as EpsonSdkDevice).disconnect();
    }

    protected async onPrint(uri: string): Promise<void> {

        await (this.callableObject as EpsonSdkDevice).addFeedLine(3);
        await (this.callableObject as EpsonSdkDevice).addImage({ source: { uri }, width: 300 });
        await (this.callableObject as EpsonSdkDevice).addCut();
        await (this.callableObject as EpsonSdkDevice).sendData();

    }

    protected async onGetPaperWidth(): Promise<any> {
        return await (this.callableObject as EpsonSdkDevice).getPrinterSetting(PrinterGetSettingsType.PRINTER_SETTING_PAPERWIDTH);
    }

    protected async onGetPrintDensity(): Promise<any> {
        return await (this.callableObject as EpsonSdkDevice).getPrinterSetting(PrinterGetSettingsType.PRINTER_SETTING_PRINTDENSITY);
    }

    protected async onGetDeviceStatus(): Promise<any> {
        // i have no idea what this will return
        console.log(await (this.callableObject as EpsonSdkDevice).getStatus());
    }
}

export class StarPrinter extends PrinterDevice {
    constructor(id: string, name: string, callableObject: StarSdkPrinter, info: Partial<PrinterInfoFields> = {}) {
        super(id, name, "star", info, callableObject);
    }

    protected async onConnect(): Promise<void> {
        const discoveredPrinter = this.callableObject as StarSdkPrinter;
        const settings = new StarConnectionSettings();
        settings.interfaceType = discoveredPrinter.connectionSettings.interfaceType;
        settings.identifier = discoveredPrinter.connectionSettings.identifier;
        settings.autoSwitchInterface = false;

        console.log({
            interfaceType: settings.interfaceType,
            identifier: settings.identifier,
            autoSwitchInterface: settings.autoSwitchInterface,
            information: discoveredPrinter.information,
        });

        const printer = new StarSdkPrinter(settings);
        printer.openTimeout = discoveredPrinter.openTimeout || 15000;

        await printer.open();
        this.callableObject = printer;
    }

    protected async onDisconnect(): Promise<void> {
        await (this.callableObject as StarSdkPrinter).close();
    }

    protected async onPrint(uri: string): Promise<void> {
        const imageParam = new StarXpandCommand.Printer.ImageParameter(
            uri,
            Number(this.info.dpi.value) || 300
        );
        imageParam.setEffectDiffusion(Boolean(this.info.effectDiffussion.value));
        if (typeof this.info.threshold.value === "number") {
            imageParam.setThreshold(this.info.threshold.value);
        }

        const builder = new StarXpandCommand.StarXpandCommandBuilder();
        builder.addDocument(
            new StarXpandCommand.DocumentBuilder().addPrinter(
                new StarXpandCommand.PrinterBuilder()
                    .styleAlignment(StarXpandCommand.Printer.Alignment.Center)
                    .actionPrintImage(imageParam)
                    .actionFeedLine(2)
                    .actionCut(StarXpandCommand.Printer.CutType.Partial),
            ),
        );

        const commands = await builder.getCommands();
        await (this.callableObject as StarSdkPrinter).print(commands);
    }

    protected async onGetPaperWidth(): Promise<any> {
        const status = await (this.callableObject as StarSdkPrinter).getStatus();
        return status.detail?.detectedPaperWidth;
    }

    protected async onGetPrintDensity(): Promise<any> {
        return null;
    }

    protected async onGetDeviceStatus(): Promise<any> {
        return await (this.callableObject as StarSdkPrinter).getStatus();
    }
}

export type Printer = PrinterDevice;
