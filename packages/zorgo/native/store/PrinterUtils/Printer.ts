import type { PrinterInfo as PrinterInfoFields } from "@shared";
import { Printer as EpsonSdkDevice, PrinterGetSettingsType } from "react-native-esc-pos-printer";
interface AsyncResult { success: boolean; error?: any; }

const defaultPrinterInfo: PrinterInfoFields =
{
    interfaceType: "LAN",
    acceptsAutoPrint: true,
    acceptsManualPrint: true,
    acceptedCategoryIds: [], // zero elements for all
    isRegisterPrinter: false,
    isKitchenPrinter: true,
    isConnnected: false,
    dpi: 300,
    verticalScale: 1,
    threshold: 0.5,
    effectDiffussion: null, // only for star
    model: "",
    status: "disconnected",
    error: null,
}
abstract class PrinterDevice {
    constructor(
        public id: string,
        public name: string,
        public provider: "star" | "epson",
        public info: Partial<PrinterInfoFields> = {},
        public callableObject: unknown  // object on which actions will be called

    ) {
        // allowing us to optionally set data, but provide defaults for the rest
        this.info = { ...defaultPrinterInfo, ...info };
    }
    /*functions that go here are functions whose bodiesmust be defined by each vendor's own sdk.*/
    protected abstract onConnect(): Promise<void>;
    protected abstract onDisconnect(): Promise<void>;
    protected abstract onPrint(uri: string): Promise<void>;
    protected abstract onGetDeviceStatus(): Promise<void>;
    protected abstract onGetPaperWidth(): Promise<any>;
    protected abstract onGetPrintDensity(): Promise<any>;

    // for normalizing async actions and helping ui to interpret
    private async _attemptAction(
        action: () => Promise<void>,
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
            () => { this.info.isConnnected = true; },
            (error) => {
                console.error("connect failed", error); this.info.isConnnected = false;
            }
        );
    }

    async disconnect(): Promise<AsyncResult> {
        return await this._attemptAction(
            () => this.onDisconnect(),
            () => { this.info.isConnnected = false; },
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
        this.info.dpi = dpi;
    }

    setVerticalScale(scale: number): void {
        this.info.verticalScale = scale;
    }

    setThreshold(threshold: number): void {
        this.info.threshold = threshold;

    }

    setRole(role: "register" | "kitchen", enabled: boolean): void {
        if (role === "register") {
            this.info.isRegisterPrinter = enabled;
        } else {
            this.info.isKitchenPrinter = enabled;
        }
    }

    setAutoPrint(enabled: boolean): void {
        this.info.acceptsAutoPrint = enabled;
    }

    setManualPrint(enabled: boolean): void {
        this.info.acceptsManualPrint = enabled;
    }

    canAcceptCategory(categoryId: number): boolean {
        if (!this.info.acceptedCategoryIds) return true;
        return this.info.acceptedCategoryIds.includes(categoryId);
    }

    setAcceptedCategories(categoryIds: number[] | undefined): void {
        this.info.acceptedCategoryIds = categoryIds;
    }
}


// make this let user set stuff
export class EpsonPrinter extends PrinterDevice {
    constructor(
        id: string,
        name: string,
        callableObject: EpsonSdkDevice
    ) {
        super(id, name, "epson", defaultPrinterInfo, callableObject);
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

export type Printer = PrinterDevice;