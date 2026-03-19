import { create } from "zustand";
import { Order, Printer, Charge } from "../../universal/interfaces";
import type { PastSession } from "./CashStore";

export interface DrawerTransaction {
	id: number;
	sessionId: number;
	amount: number;
	type: "deposit" | "withdrawal";
	note?: string;
	createdAt: string;
}

export interface DrawerReportData {
	session: PastSession;
	transactions: DrawerTransaction[];
	charges: Charge[];
}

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
	StarDeviceDiscoveryManagerFactoryClass = starIO.StarDeviceDiscoveryManagerFactory;
	StarPrinterClass = starIO.StarPrinter;
	StarXpandCommandClass = starIO.StarXpandCommand;
} catch (e) {
	console.warn("react-native-star-io10 not installed. Printing features disabled.");
}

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

// --- Printer mutex ---
// Ensures only one operation (print or drawer open) holds the printer at a time.
// All printer ops must go through withPrinter().
let printerMutex: Promise<void> = Promise.resolve();

async function withPrinter(
	selectedPrinter: any,
	fn: (printer: any) => Promise<void>
): Promise<void> {
	let releaseMutex!: () => void;
	const acquired = new Promise<void>((resolve) => { releaseMutex = resolve; });
	const prev = printerMutex;
	printerMutex = acquired;

	await prev;

	const settings = new StarConnectionSettingsClass();
	settings.interfaceType = selectedPrinter.connectionSettings.interfaceType;
	settings.identifier = selectedPrinter.connectionSettings.identifier;

	const printer = new StarPrinterClass(settings);
	try {
		await printer.open();
		await fn(printer);
	} finally {
		try { await printer.close(); } catch (e) { console.warn("close failed:", e); }
		try { await printer.dispose(); } catch (e) { console.warn("dispose failed:", e); }
		releaseMutex();
	}
}

const PRINTED_ORDER_IDS_MAX = 500;

export interface PrintState {
	discoveredPrinters: StarPrinter[];
	selectedPrinters: StarPrinter[];
	manager: StarDeviceDiscoveryManager | null;
	discoveryTimeoutHandle: ReturnType<typeof setTimeout> | null;
	status:
	| "uninitialized"
	| "initialized"
	| "discovering"
	| "discovered"
	| "connected"
	| "error"
	| "printing";
	error: string | null;
	printerDPI: number;
	receiptWidth: number;

	receiptRef: RefObject<ViewShot> | null;
	receiptReady: boolean;
	printJobQueue: Order[];
	orderInQuestion: Order | null;
	currentJobId: number | null;
	isProcessing: boolean;

	printedOrderIds: Set<number>;

	initializeStarManager: () => Promise<void>;
	processPrintQueue: () => Promise<void>;
	discoverStarPrinters: () => Promise<void>;
	captureReceipt: () => Promise<string | undefined>;
	printReceipt: () => Promise<void>;
	openRegister: () => Promise<void>;

	getDiscoveredPrinters: () => Printer[];
	getSelectedPrinters: () => Printer[];
	setReceiptReady: (ready: boolean) => void;
	setReceiptRef: (ref: RefObject<ViewShot>) => void;
	setOrderInQuestion: (order: Order) => void;
	getOrderInQuestion: () => Order | null;
	getPrinterDPI: () => number;
	setPrinterDPI: (dpi: number) => void;
	getReceiptWidth: () => number;
	setReceiptWidth: (width: number) => void;

	selectedInterfaces: InterfaceType[];
	discoveryTimeout: number;

	// --- Drawer report ---
	drawerReportData: DrawerReportData | null;
	drawerReportRef: RefObject<ViewShot> | null;
	drawerReportReady: boolean;
	printDrawerReport: (data: DrawerReportData) => Promise<void>;
}

const initialState: PrintState = {
	discoveredPrinters: [],
	selectedPrinters: [],
	manager: null,
	discoveryTimeoutHandle: null,
	status: "uninitialized",
	selectedInterfaces: [
		InterfaceTypeEnum?.Lan,
		InterfaceTypeEnum?.Usb,
		InterfaceTypeEnum?.Bluetooth,
	].filter(Boolean),
	error: null,
	discoveryTimeout: 10000,

	printedOrderIds: new Set<number>(),

	printerDPI: 200,
	receiptWidth: 300,

	receiptRef: null,
	receiptReady: false,
	printJobQueue: [],
	orderInQuestion: null,
	currentJobId: null,
	isProcessing: false,

	initializeStarManager: async () => { },
	processPrintQueue: async () => { },
	discoverStarPrinters: async () => { },
	captureReceipt: async () => "",
	printReceipt: async () => { },
	openRegister: async () => { },

	getDiscoveredPrinters: () => [],
	getSelectedPrinters: () => [],
	getPrinterDPI: () => initialState.printerDPI,
	getReceiptWidth: () => initialState.receiptWidth,
	getOrderInQuestion: () => null,
	setReceiptRef: () => { },
	setOrderInQuestion: () => { },
	setReceiptReady: () => { },
	setPrinterDPI: () => { },
	setReceiptWidth: () => { },

	drawerReportData: null,
	drawerReportRef: null,
	drawerReportReady: false,
	printDrawerReport: async () => { },
};

const usePrintStore = create<PrintState>()(
	persist(
		(set, get) => ({
			...initialState,

			initializeStarManager: async () => {
				set({ status: "uninitialized" });
				try {
					if (!StarDeviceDiscoveryManagerFactoryClass) {
						throw new Error("Star printer library not available");
					}
					const newManager = await StarDeviceDiscoveryManagerFactoryClass.create(
						get().selectedInterfaces,
					);

					set({ manager: newManager, status: "initialized" });

					newManager.discoveryTime = get().discoveryTimeout;
					newManager.onPrinterFound = (printer: StarPrinter) => {
						const existing = get().discoveredPrinters;
						const isDuplicate = existing.some(
							(p) => p?.connectionSettings?.identifier === printer?.connectionSettings?.identifier
						);
						if (!isDuplicate) {
							set({ discoveredPrinters: [...existing, printer] });
						}
						set({ status: "discovered" });
					};

					get().discoverStarPrinters();
				} catch (error) {
					set({ status: "error", error: error as string });
					throw new Error(error as string);
				}
			},

			discoverStarPrinters: async () => {
				const prevHandle = get().discoveryTimeoutHandle;
				if (prevHandle) {
					clearTimeout(prevHandle);
					set({ discoveryTimeoutHandle: null });
				}

				set({ discoveredPrinters: [] });
				try {
					const manager = get().manager;
					if (!manager) throw new Error("Manager not initialized");

					await manager.startDiscovery();
					set({ status: "discovering" });

					const handle = setTimeout(async () => {
						await manager.stopDiscovery();
						set({ discoveryTimeoutHandle: null });
						if (get().discoveredPrinters.length > 0) {
							set({ status: "discovered" });
							if (get().selectedPrinters.length === 0) {
								set({ selectedPrinters: [get().discoveredPrinters[0]] });
							}
						} else {
							set({ status: "error", error: "No printers found" });
						}
					}, get().discoveryTimeout);
					set({ discoveryTimeoutHandle: handle });
				} catch (error) {
					set({ status: "error", error: error as string });
					throw new Error(error as string);
				}
			},

			captureReceipt: async () => {
				const checkInterval = 200;
				const refMaxWaitTime = 15000;
				const readyMaxWaitTime = 20000;

				let waitedTime = 0;
				while ((!get().receiptRef || !get().receiptRef?.current) && waitedTime < refMaxWaitTime) {
					await new Promise((resolve) => setTimeout(resolve, checkInterval));
					waitedTime += checkInterval;
				}

				const receiptRef = get().receiptRef;
				if (!receiptRef || !receiptRef.current) {
					set({ error: "Receipt ref not initialized or current is null" });
					throw new Error("Receipt ref not initialized or current is null");
				}

				waitedTime = 0;
				while (!get().receiptReady && waitedTime < readyMaxWaitTime) {
					await new Promise((resolve) => setTimeout(resolve, checkInterval));
					waitedTime += checkInterval;
				}

				if (!get().receiptReady) {
					set({ error: "Receipt not marked ready within timeout" });
					throw new Error("Receipt not marked ready within timeout");
				}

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
					captureOptions.android = { delay: 200 };
				}

				await new Promise((resolve) => requestAnimationFrame(resolve));
				if (Platform.OS !== "web") {
					await new Promise<void>((resolve) =>
						InteractionManager.runAfterInteractions(() => resolve()),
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

			printReceipt: async () => {
				if (Platform.OS === "web") return;

				const selectedPrinter = get().selectedPrinters[0];
				if (!selectedPrinter) {
					await get().captureReceipt();
					throw new Error("No printer selected");
				}

				const uri = await get().captureReceipt();

				if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
					throw new Error("Star printer library not available");
				}

				const dpi = get().printerDPI;
				const imageWidthDots = Math.round(2.83464566929 * dpi);

				const imageParam = new StarXpandCommandClass.Printer.ImageParameter(
					uri || "",
					imageWidthDots,
				);
				imageParam.setEffectDiffusion(true);

				await withPrinter(selectedPrinter, async (printer) => {
					const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
					builder.addDocument(
						new StarXpandCommandClass.DocumentBuilder().addPrinter(
							new StarXpandCommandClass.PrinterBuilder()
								.styleAlignment(StarXpandCommandClass.Printer.Alignment.Center)
								.actionPrintImage(imageParam)
								.actionFeedLine(2)
								.actionCut(StarXpandCommandClass.Printer.CutType.Partial),
						),
					);
					const commands = await builder.getCommands();
					await printer.print(commands);
				});
			},

			processPrintQueue: async () => {
				let acquired = false;
				set((state) => {
					if (state.isProcessing) return state;
					acquired = true;
					return { isProcessing: true };
				});
				if (!acquired) return;

				try {
					while (get().printJobQueue.length > 0) {
						const currentOrder = get().printJobQueue[0];
						set({
							currentJobId: currentOrder.order_id,
							orderInQuestion: currentOrder,
							receiptReady: false,
							status: "printing",
						});

						await new Promise((resolve) => setTimeout(resolve, 500));

						try {
							await get().printReceipt();
							set((state) => ({
								printJobQueue: state.printJobQueue.slice(1),
							}));
						} catch (error) {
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
						status: get().discoveredPrinters.length > 0 ? "discovered" : "initialized",
					});
				}
			},
			openRegister: async () => {
				console.log("[PrinterStore]: openRegister called");
				const selectedPrinter = get().selectedPrinters[0];
				if (!selectedPrinter) throw new Error("No printer selected");
				if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
					throw new Error("Star printer library not available");
				}

				await withPrinter(selectedPrinter, async (printer) => {
					const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
					builder.addDocument(
						new StarXpandCommandClass.DocumentBuilder()
							.addDrawer(
								new StarXpandCommandClass.DrawerBuilder()
									.actionOpen(
										new StarXpandCommandClass.Drawer.OpenParameter()
											.setChannel(StarXpandCommandClass.Drawer.Channel.No1)
									)
							)
					);
					const commands = await builder.getCommands();
					await printer.print(commands); // commands is already a string, do NOT JSON.stringify
				});
			},
			printDrawerReport: async (data: DrawerReportData) => {
				if (Platform.OS === "web") return;

				// Set data, which triggers DrawerReport component to render + signal ready
				set({ drawerReportData: data, drawerReportReady: false });

				const checkInterval = 200;
				const refMaxWaitTime = 15000;
				const readyMaxWaitTime = 20000;

				let waitedTime = 0;
				while ((!get().drawerReportRef || !get().drawerReportRef?.current) && waitedTime < refMaxWaitTime) {
					await new Promise((resolve) => setTimeout(resolve, checkInterval));
					waitedTime += checkInterval;
				}

				const reportRef = get().drawerReportRef;
				if (!reportRef || !reportRef.current) {
					set({ drawerReportData: null });
					throw new Error("Drawer report ref not initialized");
				}

				waitedTime = 0;
				while (!get().drawerReportReady && waitedTime < readyMaxWaitTime) {
					await new Promise((resolve) => setTimeout(resolve, checkInterval));
					waitedTime += checkInterval;
				}

				if (!get().drawerReportReady) {
					set({ drawerReportData: null });
					throw new Error("Drawer report not ready within timeout");
				}

				await new Promise((resolve) => setTimeout(resolve, 200));

				const liveRef = get().drawerReportRef?.current;
				if (!liveRef) {
					set({ drawerReportData: null });
					throw new Error("Drawer report ref disappeared before capture");
				}

				const captureOptions: any = {
					format: "jpg",
					quality: 0.9,
					result: "tmpfile",
				};

				if (Platform.OS === "android") {
					captureOptions.android = { delay: 200 };
				}

				await new Promise((resolve) => requestAnimationFrame(resolve));

				await new Promise<void>((resolve) =>
					InteractionManager.runAfterInteractions(() => resolve()),
				);


				const uri = await captureRef(liveRef, captureOptions);

				const selectedPrinter = get().selectedPrinters[0];
				if (!selectedPrinter) {
					set({ drawerReportData: null });
					throw new Error("No printer selected");
				}

				if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
					set({ drawerReportData: null });
					throw new Error("Star printer library not available");
				}

				const dpi = get().printerDPI;
				const imageWidthDots = Math.round(2.83464566929 * dpi);

				const imageParam = new StarXpandCommandClass.Printer.ImageParameter(uri || "", imageWidthDots);
				imageParam.setEffectDiffusion(true);

				await withPrinter(selectedPrinter, async (printer) => {
					const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
					builder.addDocument(
						new StarXpandCommandClass.DocumentBuilder().addPrinter(
							new StarXpandCommandClass.PrinterBuilder()
								.styleAlignment(StarXpandCommandClass.Printer.Alignment.Center)
								.actionPrintImage(imageParam)
								.actionFeedLine(2)
								.actionCut(StarXpandCommandClass.Printer.CutType.Partial),
						),
					);
					const commands = await builder.getCommands();
					await printer.print(commands);
				});

				set({ drawerReportData: null });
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
			getReceiptWidth: () => {
				return get().receiptWidth;
			},
			setReceiptWidth: (width: number) => {
				set({ receiptWidth: width });
			},
		}),
		{
			name: "printer",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				printerDPI: state.printerDPI,
				receiptWidth: state.receiptWidth,
			}),
		},
	),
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
const printReceipt = () => {
	usePrintStore.getState().printReceipt();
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
const useGetReceiptWidth = () => {
	return usePrintStore((state) => state.receiptWidth);
};
const useSetReceiptWidth = (width: number) => {
	usePrintStore.getState().setReceiptWidth(width);
};
const setReceiptReady = (ready: boolean) => {
	usePrintStore.getState().setReceiptReady(ready);
};
const addToPrintQueue = (order: Order, manual = false) => {
	const state = usePrintStore.getState();

	if (!manual && state.printedOrderIds.has(order.order_id)) return;

	const isDuplicate = state.printJobQueue.some((o) => o.order_id === order.order_id);
	if (isDuplicate) return;

	usePrintStore.setState((state) => {
		let nextPrinted = state.printedOrderIds;
		if (!manual) {
			nextPrinted = new Set([...state.printedOrderIds, order.order_id]);
			if (nextPrinted.size > PRINTED_ORDER_IDS_MAX) {
				const arr = [...nextPrinted].sort((a, b) => a - b);
				nextPrinted = new Set(arr.slice(-PRINTED_ORDER_IDS_MAX));
			}
		}
		return {
			printJobQueue: [...state.printJobQueue, order],
			printedOrderIds: nextPrinted,
		};
	});

	if (!usePrintStore.getState().isProcessing) {
		void usePrintStore.getState().processPrintQueue();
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
	printReceipt,
	useGetReceiptRef,
	useGetPrinterDPI,
	useSetPrinterDPI,
	useGetReceiptWidth,
	useSetReceiptWidth,
	setReceiptReady,
	addToPrintQueue,
};

export default usePrintStore;