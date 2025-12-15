import { create } from "zustand";
import {
	Order,
	Printer,
	ReceiptComponent,
	ReceiptTemplate,
} from "../../universal/interfaces";

// Import star-io10 types conditionally
type InterfaceType = any;
type StarConnectionSettings = any;
type StarDeviceDiscoveryManager = any;
type StarDeviceDiscoveryManagerFactory = any;
type StarPrinter = any;
type StarXpandCommand = any;

let InterfaceTypeEnum: any;
let StarConnectionSettingsClass: any;
let StarDeviceDiscoveryManagerFactoryClass: any;
let StarPrinterClass: any;
let StarXpandCommandClass: any;

try {
	const starIO = require("react-native-star-io10");
	InterfaceTypeEnum = starIO.InterfaceType;
	StarConnectionSettingsClass = starIO.StarConnectionSettings;
	StarDeviceDiscoveryManagerFactoryClass =
		starIO.StarDeviceDiscoveryManagerFactory;
	StarPrinterClass = starIO.StarPrinter;
	StarXpandCommandClass = starIO.StarXpandCommand;
} catch (e) {
	// Star IO10 not installed - printing features will not work
	console.warn(
		"react-native-star-io10 not installed. Printing features disabled."
	);
}

import { supabase } from "../utils/supabase";
import { Platform, InteractionManager } from "react-native";
import ViewShot, { captureRef } from "react-native-view-shot";
import { RefObject } from "react";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)

*/

export interface PrintState {
	discoveredPrinters: StarPrinter[];
	selectedPrinters: StarPrinter[];
	manager: StarDeviceDiscoveryManager | null;
	status:
	| "uninitialized" // manager is not initialized
	| "initialized"
	| "discovering"
	| "discovered" // printers found but not selected
	| "connected" // ready to print
	| "error" // check error message
	| "printing";
	error: string | null;
	printerDPI: number; // printer dots per inch

	receiptRef: RefObject<ViewShot> | null; // viewshot of receipt component
	receiptReady: boolean;
	receiptComponents: ReceiptComponent[]; // all the parts available to render on the receipt
	receiptTemplates: ReceiptTemplate[]; // all the templates available to render on the receipt
	printJobQueue: Order[]; // queue of orders to print
	orderInQuestion: Order | null;
	currentJobId: number | null;
	isProcessing: boolean;
	fetchReceiptComponents: () => Promise<void>; // initialize the receipt components and templates
	initializePrinters: () => Promise<void>;
	initializeStarManager: () => Promise<void>;
	processPrintQueue: () => Promise<void>;

	discoverStarPrinters: () => Promise<void>;
	captureReceipt: () => Promise<string | undefined>;
	printReceipt: () => Promise<void>;

	// getters
	getReceiptComponents: () => Promise<void>;
	getReceiptTemplates: () => Promise<void>;
	getDiscoveredPrinters: () => Printer[];
	getSelectedPrinters: () => Printer[];

	// setters
	setReceiptReady: (ready: boolean) => void;
	setReceiptRef: (ref: RefObject<ViewShot>) => void;
	setOrderInQuestion: (order: Order) => void;
	getOrderInQuestion: () => Order | null;
	getPrinterDPI: () => number;
	setPrinterDPI: (dpi: number) => void;

	selectedInterfaces: InterfaceType[];
	discoveryTimeout: number;
}

const initialState: PrintState = {
	discoveredPrinters: [],
	selectedPrinters: [],
	manager: null,
	status: "uninitialized",
	selectedInterfaces: [
		InterfaceTypeEnum?.Lan,
		InterfaceTypeEnum?.Usb,
		InterfaceTypeEnum?.Bluetooth,
	].filter(Boolean),
	error: null,
	discoveryTimeout: 10000,

	// these settings worked best on amigos 17 mile printer
	printerDPI: 300,

	receiptRef: null,
	receiptReady: false,
	receiptComponents: [],
	receiptTemplates: [],
	printJobQueue: [],
	orderInQuestion: null,
	currentJobId: null,
	isProcessing: false,

	fetchReceiptComponents: async () => { },
	initializePrinters: async () => { },
	initializeStarManager: async () => { },
	processPrintQueue: async () => { },

	discoverStarPrinters: async () => { },
	captureReceipt: async () => "",
	printReceipt: async () => { },

	getReceiptComponents: async () => { },
	getReceiptTemplates: async () => { },
	getDiscoveredPrinters: () => [],
	getSelectedPrinters: () => [],
	getPrinterDPI: () => initialState.printerDPI,
	getOrderInQuestion: () => null,

	setReceiptRef: (ref: RefObject<ViewShot>) => { },
	setOrderInQuestion: (order: Order) => { },
	setReceiptReady: (ready: boolean) => { },
	setPrinterDPI: (dpi: number) => { },
};

const usePrintStore = create<PrintState>()(
	persist(
		(set, get) => ({
			...initialState,

			// starts the manager which discovers and connects
			// to star peripherals
			initializeStarManager: async () => {
				set({ status: "uninitialized" });
				try {
					if (!StarDeviceDiscoveryManagerFactoryClass) {
						throw new Error("Star printer library not available");
					}
					const newManager =
						await StarDeviceDiscoveryManagerFactoryClass.create(
							get().selectedInterfaces
						);

					set({ manager: newManager });
					set({ status: "initialized" });

					newManager.discoveryTime = get().discoveryTimeout;
					newManager.onPrinterFound = (printer: StarPrinter) => {
						set({ discoveredPrinters: [...get().discoveredPrinters, printer] });
						set({ status: "discovered" });
					};

					get().discoverStarPrinters();
				} catch (error) {
					set({ status: "error", error: error as string });
					throw new Error(error as string);
				}
			},

			// initializes the receipt components and templates
			fetchReceiptComponents: async () => {
				const franchise_id = 1; // TODO: get franchise_id from user;

				try {
					const { data, error } = await supabase
						.from("receipt_components")
						.select("*");

					if (error) throw error;

					set({ receiptComponents: data || [] });
				} catch (error) {
					set({
						receiptComponents: [],
						error: `Failed to fetch receipt components: ${error}`,
					});
				}

				try {
					const { data, error } = await supabase
						.from("receipt_templates")
						.select(
							"*, receipt_layout(layout_id, template_id, component_id, display_order, properties)"
						)
						.eq("franchise_id", franchise_id);

					if (error) throw error;

					if (!data || data.length === 0) {
						set({
							receiptTemplates: [],
							error: `No receipt templates found for franchise_id: ${franchise_id}`,
						});
						return;
					}

					set({ receiptTemplates: data });
				} catch (error) {
					set({
						receiptTemplates: [],
						error: `Failed to fetch receipt templates: ${error}`,
					});
				}
			},

			// condition: access to all permissions is OK
			discoverStarPrinters: async () => {
				try {
					const manager = get().manager;

					if (!manager) {
						throw new Error("Manager not initialized");
					}

					await manager.startDiscovery();

					set({ status: "discovering" });

					// stop discovery after timeout
					setTimeout(async () => {
						await manager.stopDiscovery();
						if (get().discoveredPrinters.length > 0) {
							set({ status: "discovered" });
							set({ selectedPrinters: get().discoveredPrinters });
						} else {
							set({ status: "error", error: "No printers found" });
						}
					}, get().discoveryTimeout);
				} catch (error) {
					set({ status: "error", error: error as string });
					throw new Error(error as string);
				}
			},

			// condition: receiptRef to current order is available AND receipt component for current order is confirmed available
			captureReceipt: async () => {

				const checkInterval = 200; // ms
				const refMaxWaitTime = 15000; // 15s to allow mount and ref assignment
				const readyMaxWaitTime = 20000; // 20s to allow complex receipts to render

				// 1) Wait for receiptRef to be initialized and current to be available
				let waitedTime = 0;
				while (
					(!get().receiptRef || !get().receiptRef?.current) &&
					waitedTime < refMaxWaitTime
				) {
					await new Promise((resolve) => setTimeout(resolve, checkInterval));
					waitedTime += checkInterval;
				}

				const receiptRef = get().receiptRef;
				if (!receiptRef || !receiptRef.current) {

					set({ error: "Receipt ref not initialized or current is null" });
					throw new Error("Receipt ref not initialized or current is null");
				}

				// 2) Wait for UI to signal readiness
				waitedTime = 0;
				while (!get().receiptReady && waitedTime < readyMaxWaitTime) {
					await new Promise((resolve) => setTimeout(resolve, checkInterval));
					waitedTime += checkInterval;
				}

				if (!get().receiptReady) {
					set({
						error: "Receipt not marked ready within timeout",
					});
					throw new Error("Receipt not marked ready within timeout");
				}

				// Small settle delay for layout stabilizing
				await new Promise((resolve) => setTimeout(resolve, 200));

				const liveRef = get().receiptRef?.current;
				if (!liveRef) {
					set({ error: "Receipt ref disappeared before capture" });
					throw new Error("Receipt ref disappeared before capture");
				}

				const captureOptions: any = {
					format: "jpg",
					quality: 0.9,
					result: "tmpfile",
				};

				if (Platform.OS === "android") {
					captureOptions.android = {
						delay: 200,
					};
				}

				await new Promise((resolve) => requestAnimationFrame(resolve));
				if (Platform.OS !== "web") {
					await new Promise<void>((resolve) =>
						InteractionManager.runAfterInteractions(() => resolve())
					);
				}

				const uri = await captureRef(liveRef, captureOptions);
				if (!uri) {
					set({ error: "Captured URI is empty" });
					throw new Error("Captured URI is empty");
				}

				set({ error: null });
				return uri;
			},



			// raw print function; ran by processPrintQueue
			printReceipt: async () => {
				if (Platform.OS === "web") {
					return;
				}

				const selectedPrinter = get().selectedPrinters[0];
				if (!selectedPrinter) {
					// Attempt capture even when printer is missing (so we can debug ref readiness)
					await get().captureReceipt();
					throw new Error("No printer selected");
				}

				const uri = await get().captureReceipt();

				if (
					!StarConnectionSettingsClass ||
					!StarPrinterClass ||
					!StarXpandCommandClass
				) {
					// capture already happened above; still surface the printing error
					throw new Error("Star printer library not available");
				}

				const settings = new StarConnectionSettingsClass();

				settings.interfaceType =
					selectedPrinter.connectionSettings.interfaceType;
				settings.identifier = selectedPrinter.connectionSettings.identifier;

				const dpi = get().printerDPI;
				const imageWidthDots = Math.round(2.83464566929 * dpi);

				/*
	i found that the optimal formula is the ratio
	maximumPrinterWidth / 25.4
	25.4 are the millimeters in an inch

	this will be dynamically calculated once we put together a
	library of the star printers and their max print widths
	*/

				const imageParam = new StarXpandCommandClass.Printer.ImageParameter(
					uri || "",
					imageWidthDots
				);

				imageParam.setEffectDiffusion(true);

				const printer = new StarPrinterClass(settings);
				let printError: any = null;

				try {
					await printer.open();
					const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
					builder.addDocument(
						new StarXpandCommandClass.DocumentBuilder().addPrinter(
							new StarXpandCommandClass.PrinterBuilder()
								.styleAlignment(StarXpandCommandClass.Printer.Alignment.Center)
								.actionPrintImage(imageParam)
								.actionFeedLine(2)
								.actionCut(StarXpandCommandClass.Printer.CutType.Partial)
						)
					);
					const commands = await builder.getCommands();
					await printer.print(commands);
				} catch (error) {
					printError = error;
					set({ status: "error", error: "problem printing: " + error });
				} finally {
					// Clean up printer resources
					try {
						await printer.close();
					} catch (closeError: any) {
						console.warn("Failed to close printer connection:", closeError);
						// Don't overwrite print error if one exists
						if (!printError) {
							printError = new Error("Failed to close printer: " + closeError);
						}
					}

					try {
						await printer.dispose();
					} catch (disposeError: any) {
						console.warn("Failed to dispose printer object:", disposeError);
						// Don't overwrite existing errors
						if (!printError) {
							printError = new Error(
								"Failed to dispose printer: " + disposeError
							);
						}
					}

					// If any error occurred, throw it to trigger retry logic
					if (printError) {
						throw printError;
					}
				}
			},

			// single-threaded queue processor
			processPrintQueue: async () => {

				// prevent concurrent processors (atomic acquire)
				let acquired = false;
				set((state) => {
					if (state.isProcessing) return state;
					acquired = true;
					return { isProcessing: true };
				});
				if (!acquired) return;

				if (get().receiptTemplates.length === 0) {
					set({
						status: "error",
						error: "No receipt templates loaded",
					});
					set({ isProcessing: false });
					return;
				}

				if (get().receiptComponents.length === 0) {
					set({
						status: "error",
						error: "No receipt components loaded",
					});
					set({ isProcessing: false });
					return;
				}

				try {
					while (get().printJobQueue.length > 0) {
						const currentOrder = get().printJobQueue[0];
						set({
							currentJobId: currentOrder.order_id,
							orderInQuestion: currentOrder,
							receiptReady: false,
							status: "printing",
						});

						try {
							await get().printReceipt();
							// remove item being printed
							set((state) => ({
								printJobQueue: state.printJobQueue.slice(1),
							}));
						} catch (error) {

							// Debug-mode behavior: allow queue to proceed (so we can observe capture/ref behavior)
							// even when there is no printer selected.
							if (String(error).includes("No printer selected")) {
								set((state) => ({
									printJobQueue: state.printJobQueue.slice(1),
								}));
								set({
									status: "error",
									error: "No printer selected (capture attempted). Continuing queue for debug.",
								});
								continue;
							}

							set({
								status: "error",
								error: `Print failed for order ${currentOrder.order_id}: ${error}`,
							});
							break;
						}
					}
				} finally {
					set({
						isProcessing: false,
						currentJobId: null,
						orderInQuestion: null,
						status:
							get().discoveredPrinters.length > 0
								? "discovered"
								: "initialized",
					});
				}
			},

			setReceiptRef: (ref: RefObject<ViewShot>) => {
				set({ receiptRef: ref });
			},
			setOrderInQuestion: (order: Order) => {
				set({ orderInQuestion: order });
			},
			setReceiptReady: (ready: boolean) => {
				set({ receiptReady: ready });
			},
			getOrderInQuestion: () => {
				return get().orderInQuestion;
			},
			getPrinterDPI: () => {
				return get().printerDPI;
			},
			setPrinterDPI: (dpi: number) => {
				set({ printerDPI: dpi });
			},
		}),
		{
			name: "printer",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => {
				return {
					printerDPI: state.printerDPI,
				};
			},
		}
	)
);

// Export functions and hooks
const setOrderInQuestion = (order: Order) => {
	usePrintStore.getState().setOrderInQuestion(order);
};
const useGetOrderInQuestion = () => {
	return usePrintStore((state) => state.orderInQuestion);
};
const useGetStatus = () => {
	return usePrintStore((state) => state.status);
};
const useGetPrinters = () => {
	return usePrintStore((state) => state.discoveredPrinters);
};
const useGetSelectedPrinters = () => {
	return usePrintStore((state) => state.selectedPrinters);
};
const useGetManager = () => {
	return usePrintStore((state) => state.manager);
};
const useGetError = () => {
	return usePrintStore((state) => state.error);
};
const initializeManager = () => {
	usePrintStore.getState().initializeStarManager();
};
const useDiscoverPrinters = () => {
	usePrintStore.getState().discoverStarPrinters();
};
const printReceipt = () => {
	usePrintStore.getState().printReceipt();
};
const initializeReceipts = () => {
	usePrintStore.getState().fetchReceiptComponents();
};
const useGetReceiptTemplates = () => {
	return usePrintStore((state) => state.receiptTemplates);
};
const useGetReceiptComponents = () => {
	return usePrintStore((state) => state.receiptComponents);
};
const useGetReceiptRef = () => {
	return usePrintStore((state) => state.receiptRef);
};
const useGetPrinterDPI = () => {
	return usePrintStore((state) => state.printerDPI);
};
const useSetPrinterDPI = (dpi: number) => {
	usePrintStore.getState().setPrinterDPI(dpi);
};
const setReceiptReady = (ready: boolean) => {
	usePrintStore.getState().setReceiptReady(ready);
};
const addToPrintQueue = (order: Order) => {
	const store = usePrintStore.getState();
	const isDuplicate = store.printJobQueue.some(
		(o) => o.order_id === order.order_id
	);
	if (isDuplicate) {
		return;
	}



	usePrintStore.setState((state) => ({
		printJobQueue: [...state.printJobQueue, order],
	}));

	if (!store.isProcessing) {
		void store.processPrintQueue();
	}
};

export {
	setOrderInQuestion,
	useGetOrderInQuestion,
	useGetStatus,
	useGetPrinters,
	useGetSelectedPrinters,
	useGetManager,
	useGetError,
	initializeManager,
	useDiscoverPrinters,
	printReceipt,
	initializeReceipts,
	useGetReceiptTemplates,
	useGetReceiptComponents,
	useGetReceiptRef,
	useGetPrinterDPI,
	useSetPrinterDPI,
	setReceiptReady,
	addToPrintQueue,
};

export default usePrintStore;
