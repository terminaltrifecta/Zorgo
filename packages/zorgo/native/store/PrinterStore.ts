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

interface AndroidBluetoothDevice {
	address: string;
	name: string;
	bondState?: number;
	type?: number;
}

type InterfaceType = any;
type StarDeviceDiscoveryManager = any;
type StarPrinter = any;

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

import { Platform, InteractionManager, NativeModules } from "react-native";
import ViewShot, { captureRef } from "react-native-view-shot";
import { RefObject } from "react";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import useLogStore from "../../universal/store/LogStore";
import { buildPosSignal } from "../utils/posHealthChecks";
import { trackPosTelemetry } from "../../universal/utils/trackPosTelemetry";
import { ensureAndroidLocationServicesEnabled } from "../utils/androidBlePermissions";

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
*/

// Per-printer mutexes — each printer serializes its own jobs independently,
// so a kitchen print and a register open can happen simultaneously.
const printerMutexes = new Map<string, Promise<void>>();
const PRINT_JOB_TIMEOUT_MS = 15_000;

/** Passed into health telemetry for image-based print jobs (receipt, report, test). */
export type PrinterImagePrintJobKind =
	| "receipt_queue"
	| "receipt_manual"
	| "drawer_report"
	| "test_print"
	| "unknown";

async function withTimeout<T>(
	promise: Promise<T>,
	timeoutMs: number,
	timeoutMessage: string,
): Promise<T> {
	let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

	const timeoutPromise = new Promise<T>((_, reject) => {
		timeoutHandle = setTimeout(() => {
			const timeoutError = new Error(timeoutMessage);
			timeoutError.name = "TimeoutError";
			reject(timeoutError);
		}, timeoutMs);
	});

	try {
		return await Promise.race([promise, timeoutPromise]);
	} finally {
		if (timeoutHandle) {
			clearTimeout(timeoutHandle);
		}
	}
}

async function logPrinterDiagnostics(printer: any): Promise<void> {
	if (!__DEV__) {
		return;
	}
	try {
		const info = printer.information;
		const cs = printer.connectionSettings;

		console.log("[PrinterStore] ===== PRINTER DIAGNOSTICS =====");

		// --- Connection settings (always available) ---
		console.log("[PrinterStore] [connection] interfaceType:", cs?.interfaceType);
		console.log("[PrinterStore] [connection] identifier:", cs?.identifier);

		// --- StarPrinterInformation (populated after open()) ---
		if (!info) {
			console.warn("[PrinterStore] [info] printer.information is undefined — model/emulation unavailable");
		} else {
			console.log("[PrinterStore] [info] model:", info.model);
			console.log("[PrinterStore] [info] emulation:", info.emulation);

			// --- StarPrinterInformationDetail (SDK >= 1.8.0) ---
			// Per SDK docs, only the interface used during discovery is populated
			const detail = info.detail;
			if (!detail) {
				console.warn("[PrinterStore] [info] detail is undefined (SDK < 1.8.0?)");
			} else {
				const lan = detail.lan;
				if (lan) {
					console.log("[PrinterStore] [detail/lan] macAddress:", lan.macAddress);
					console.log("[PrinterStore] [detail/lan] ipAddress:", lan.ipAddress);
				}

				const bt = detail.bluetooth;
				if (bt) {
					console.log("[PrinterStore] [detail/bluetooth] deviceName:", bt.deviceName);
					console.log("[PrinterStore] [detail/bluetooth] address:", bt.address);
					console.log("[PrinterStore] [detail/bluetooth] portName:", bt.portName);
					console.log("[PrinterStore] [detail/bluetooth] serialNumber:", bt.serialNumber);
				}

				const btle = detail.bluetoothLE;
				if (btle) {
					console.log("[PrinterStore] [detail/bluetoothLE] deviceName:", btle.deviceName);
					console.log("[PrinterStore] [detail/bluetoothLE] address:", btle.address);
					console.log("[PrinterStore] [detail/bluetoothLE] portName:", btle.portName);
				}

				const usb = detail.usb;
				if (usb) {
					console.log("[PrinterStore] [detail/usb] portName:", usb.portName);
					console.log("[PrinterStore] [detail/usb] productSerialNumber:", usb.productSerialNumber);
					console.log("[PrinterStore] [detail/usb] usbSerialNumber:", usb.usbSerialNumber);
				}

				if (!lan && !bt && !btle && !usb) {
					console.warn("[PrinterStore] [detail] all interface detail fields are null/undefined");
				}
			}
		}

		// --- StarPrinterStatus (live poll via getStatus()) ---
		try {
			const status = await printer.getStatus();
			console.log("[PrinterStore] [status] hasError:", status.hasError);
			console.log("[PrinterStore] [status] coverOpen:", status.coverOpen);
			console.log("[PrinterStore] [status] paperEmpty:", status.paperEmpty);
			console.log("[PrinterStore] [status] paperNearEmpty:", status.paperNearEmpty);
			console.log("[PrinterStore] [status] drawerOpenCloseSignal:", status.drawerOpenCloseSignal);
			if (status.detail) {
				console.log("[PrinterStore] [status/detail]", JSON.stringify(status.detail));
			}
		} catch (statusErr) {
			console.warn("[PrinterStore] [status] getStatus() failed:", statusErr);
		}

		console.log("[PrinterStore] ===== END DIAGNOSTICS =====");
	} catch (diagErr) {
		console.warn("[PrinterStore] Diagnostics threw unexpectedly:", diagErr);
	}
}

async function withPrinter(
	selectedPrinter: any,
	fn: (printer: any) => Promise<void>
): Promise<void> {
	const id = String(selectedPrinter?.connectionSettings?.identifier || "default");
	let releaseMutex!: () => void;
	const acquired = new Promise<void>((resolve) => { releaseMutex = resolve; });
	const prev = printerMutexes.get(id) ?? Promise.resolve();
	printerMutexes.set(id, acquired);

	await prev;

	const settings = new StarConnectionSettingsClass();
	settings.interfaceType = selectedPrinter.connectionSettings.interfaceType;
	settings.identifier = selectedPrinter.connectionSettings.identifier;

	const printer = new StarPrinterClass(settings);
	try {
		await printer.open();
		await logPrinterDiagnostics(printer);
		await fn(printer);
	} finally {
		try { await printer.close(); } catch (e) { console.warn("close failed:", e); }
		try { await printer.dispose(); } catch (e) { console.warn("dispose failed:", e); }
		releaseMutex();
	}
}

function getPrinterId(printer: any): string {
	return String(printer?.connectionSettings?.identifier || "");
}

const AndroidBluetoothPrinterModule = NativeModules.AndroidBluetoothPrinterModule as
	| {
		scanDevices: (options?: {
			timeoutMs?: number;
			includePaired?: boolean;
		}) => Promise<AndroidBluetoothDevice[]>;
		pairDevice: (address: string) => Promise<"bonded" | "already_bonded">;
		getPairedDevices: () => Promise<AndroidBluetoothDevice[]>;
	}
	| undefined;

// --- Helpers ---

function inferDpiFromModel(model?: string): number {
	if (!model) return DEFAULT_PROFILE_DPI;
	const normalized = model.toUpperCase();
	if (normalized.includes("TSP847")) return 300;
	if (normalized.includes("TSP700II")) return 180;
	return 203;
}

function getDefaultProfile(printer?: any, fallbackWidth = 300): PrinterProfile {
	const model = printer?.information?.model;
	return {
		dpi: inferDpiFromModel(model),
		receiptWidth: fallbackWidth,
		widthMm: DEFAULT_PRINTABLE_WIDTH_MM,
		imageScale: 1,
		model,
		updatedAt: new Date().toISOString(),
	};
}

// Polls a ref and readiness flag, then captures the view as a JPEG temp file.
// Used by both receipt and drawer-report capture to avoid duplication.
async function captureView(
	getRef: () => RefObject<ViewShot> | null,
	isReady: () => boolean,
): Promise<string> {
	const interval = 200;
	let waited = 0;

	while (!getRef()?.current && waited < 15000) {
		await new Promise((r) => setTimeout(r, interval));
		waited += interval;
	}
	const ref = getRef()?.current;
	if (!ref) throw new Error("Ref not initialized within timeout");

	waited = 0;
	while (!isReady() && waited < 20000) {
		await new Promise((r) => setTimeout(r, interval));
		waited += interval;
	}
	if (!isReady()) throw new Error("Not ready within timeout");

	await new Promise((r) => setTimeout(r, 200));
	const liveRef = getRef()?.current;
	if (!liveRef) throw new Error("Ref disappeared before capture");

	const opts: any = { format: "jpg", quality: 0.9, result: "tmpfile" };
	if (Platform.OS === "android") opts.android = { delay: 200 };

	await new Promise((r) => requestAnimationFrame(r));
	if (Platform.OS !== "web") {
		await new Promise<void>((r) => InteractionManager.runAfterInteractions(() => r()));
	}

	const uri = await captureRef(liveRef, opts);
	if (!uri) throw new Error("Captured URI is empty");
	return uri;
}

// Sends a pre-captured image URI to multiple printers in parallel.
// Because each printer has its own mutex, independent printers don't block each other.
async function sendImageToPrinters(
	uri: string,
	printers: any[],
	getProfile: (id: string) => PrinterProfile,
	printJobKind: PrinterImagePrintJobKind = "unknown",
): Promise<void> {
	if (!StarXpandCommandClass) throw new Error("Star printer library not available");

	await Promise.all(printers.map(async (targetPrinter) => {
		const printerId = getPrinterId(targetPrinter);
		void useLogStore.getState().trackHealthSignal(buildPosSignal("printer_job_started", {
			details: { printer_id: printerId, job_kind: printJobKind },
		}));
		const profile = getProfile(printerId);
		const effectiveDpi = Math.max(1, Math.round(profile.dpi * profile.imageScale));
		const imageWidthDots = Math.round((profile.widthMm / 25.4) * effectiveDpi);

		const imageParam = new StarXpandCommandClass.Printer.ImageParameter(uri, imageWidthDots);
		imageParam.setEffectDiffusion(true);

		try {
			await withPrinter(targetPrinter, async (printer) => {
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
				await withTimeout(
					printer.print(commands),
					PRINT_JOB_TIMEOUT_MS,
					`Printer ${printerId || "unknown"} timed out`,
				);
			});
		void useLogStore.getState().trackHealthSignal(buildPosSignal(
			"printer_job_succeeded",
			{ details: { printer_id: printerId, job_kind: printJobKind } },
		));
		void useLogStore.getState().trackHealthSignal(buildPosSignal(
			"printer_last_print_recorded",
			{ resultOverride: "success", details: { printer_id: printerId, job_kind: printJobKind } },
		));
		} catch (error) {
			const failureReason =
				error instanceof Error ? error.message : String(error);
			if (error instanceof Error && error.name === "TimeoutError") {
			void useLogStore.getState().trackHealthSignal(buildPosSignal(
				"printer_job_timed_out",
				{ failureReason, details: { printer_id: printerId, job_kind: printJobKind } },
			));
				void useLogStore.getState().trackHealthSignal(buildPosSignal(
				"printer_last_print_recorded",
				{ resultOverride: "timeout", failureReason, details: { printer_id: printerId, job_kind: printJobKind } },
			));
			} else {
			void useLogStore.getState().trackHealthSignal(buildPosSignal(
				"printer_job_failed",
				{ failureReason, details: { printer_id: printerId, job_kind: printJobKind } },
			));
			void useLogStore.getState().trackHealthSignal(buildPosSignal(
				"printer_last_print_recorded",
				{ resultOverride: "failure", failureReason, details: { printer_id: printerId, job_kind: printJobKind } },
			));
			}
			throw error;
		}
	}));
}

// --- Constants & Types ---

const PRINTED_ORDER_IDS_MAX = 500;
const DEFAULT_PRINTABLE_WIDTH_MM = 72;
const DEFAULT_PROFILE_DPI = 203;

export type PrinterRole = "register" | "kitchen";

export interface PrinterProfile {
	dpi: number;
	receiptWidth: number;
	widthMm: number;
	imageScale: number;
	model?: string;
	updatedAt: string;
}

export interface PrinterAssignments {
	register: string[];
	kitchen: string[];
}

export interface PrinterRouting {
	autoPrintRoles: PrinterRole[];
	manualPrintRoles: PrinterRole[];
}

/** JSON-safe; used to rebuild manual BT printers after app restart / update. */
export interface SavedBluetoothPrinter {
	address: string;
	displayName: string;
}

type PrintJobSource = "auto" | "manual";

interface PrintQueueItem {
	order: Order;
	source: PrintJobSource;
}

const DEFAULT_ASSIGNMENTS: PrinterAssignments = { register: [], kitchen: [] };

const DEFAULT_ROUTING: PrinterRouting = {
	autoPrintRoles: ["register"],
	manualPrintRoles: ["register"],
};

function rebuildDiscoveredFromSavedBluetooth(
	saved: SavedBluetoothPrinter[] | undefined,
): StarPrinter[] {
	if (!saved?.length || !InterfaceTypeEnum?.Bluetooth) return [];
	return saved.map(
		(s) =>
			({
				connectionSettings: {
					interfaceType: InterfaceTypeEnum.Bluetooth,
					identifier: s.address,
					type: "Bluetooth",
				},
				information: { model: s.displayName },
			}) as StarPrinter,
	);
}

function normalizeSavedBluetooth(
	raw: unknown,
): SavedBluetoothPrinter[] {
	if (!Array.isArray(raw)) return [];
	const out: SavedBluetoothPrinter[] = [];
	for (const item of raw) {
		if (!item || typeof item !== "object") continue;
		const address = (item as { address?: string }).address;
		if (typeof address !== "string" || !address.trim()) continue;
		const displayName =
			typeof (item as { displayName?: string }).displayName === "string"
				? (item as { displayName: string }).displayName
				: "Bluetooth Printer";
		out.push({ address, displayName });
	}
	return out;
}

export interface PrintState {
	discoveredPrinters: StarPrinter[];
	scannedBluetoothPrinters: AndroidBluetoothDevice[];
	connectedPrinterIds: string[];
	printerAssignments: PrinterAssignments;
	printerRouting: PrinterRouting;
	printerProfiles: Record<string, PrinterProfile>;
	manager: StarDeviceDiscoveryManager | null;
	discoveryTimeoutHandle: ReturnType<typeof setTimeout> | null;
	status:
	| "uninitialized"
	| "initialized"
	| "discovering"
	| "discovered"
	| "connected"
	| "error"
	| "printing"
	| "scanning_bluetooth";
	error: string | null;

	receiptRef: RefObject<ViewShot> | null;
	receiptReady: boolean;
	printJobQueue: PrintQueueItem[];
	orderInQuestion: Order | null;
	currentJobId: number | null;
	isProcessing: boolean;
	printedOrderIds: Set<number>;

	selectedInterfaces: InterfaceType[];
	discoveryTimeout: number;
	/** Manually added BT printers (persisted); rebuilt into `discoveredPrinters` on hydrate. */
	savedBluetoothPrinters: SavedBluetoothPrinter[];

	drawerReportData: DrawerReportData | null;
	drawerReportRef: RefObject<ViewShot> | null;
	drawerReportReady: boolean;

	initializeStarManager: () => Promise<void>;
	processPrintQueue: () => Promise<void>;
	discoverStarPrinters: () => Promise<void>;
	captureReceipt: () => Promise<string>;
	printReceipt: (role?: PrinterRole, printerIdOverride?: string) => Promise<void>;
	openRegister: () => Promise<void>;
	printDrawerReport: (data: DrawerReportData) => Promise<void>;
	printTest: () => Promise<void>;

	getDiscoveredPrinters: () => Printer[];
	getAssignedPrinterIds: (role: PrinterRole) => string[];
	getPrintersForRole: (role: PrinterRole) => StarPrinter[];
	getConnectedPrinters: () => StarPrinter[];
	getPrinterProfile: (printerId: string) => PrinterProfile;
	getPrinterRouting: () => PrinterRouting;
	getOrderInQuestion: () => Order | null;

	setReceiptReady: (ready: boolean) => void;
	setReceiptRef: (ref: RefObject<ViewShot>) => void;
	setOrderInQuestion: (order: Order) => void;

	scanAndroidBluetoothPrinters: () => Promise<void>;
	addBluetoothPrinterByAddress: (address: string, name?: string) => Promise<void>;
	connectPrinterById: (printerId: string) => Promise<void>;
	disconnectPrinterById: (printerId: string) => void;
	checkPrinterConnectivity: () => Promise<void>;
	setRoutingRoles: (key: keyof PrinterRouting, roles: PrinterRole[]) => void;
	togglePrinterRoleAssignment: (printer: StarPrinter | string, role: PrinterRole) => void;
	setPrinterProfile: (printer: StarPrinter | string, patch: Partial<PrinterProfile>) => void;
	setPrinterRolesForId: (printerId: string, roles: PrinterRole[]) => void;
}

const usePrintStore = create<PrintState>()(
	persist(
		(set, get) => ({
			// --- State ---
			discoveredPrinters: [],
			scannedBluetoothPrinters: [],
			connectedPrinterIds: [],
			printerAssignments: DEFAULT_ASSIGNMENTS,
			printerRouting: DEFAULT_ROUTING,
			printerProfiles: {},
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
			savedBluetoothPrinters: [],
			printedOrderIds: new Set<number>(),
			receiptRef: null,
			receiptReady: false,
			printJobQueue: [],
			orderInQuestion: null,
			currentJobId: null,
			isProcessing: false,
			drawerReportData: null,
			drawerReportRef: null,
			drawerReportReady: false,

			// --- Actions ---

			initializeStarManager: async () => {
				const prevHandle = get().discoveryTimeoutHandle;
				if (prevHandle) {
					clearTimeout(prevHandle);
					set({ discoveryTimeoutHandle: null });
				}
				const prevManager = get().manager;
				if (prevManager) {
					try {
						await prevManager.stopDiscovery();
					} catch {
						/* not discovering or already torn down */
					}
					set({ manager: null });
				}

				set({ status: "uninitialized" });
				try {
					if (!StarDeviceDiscoveryManagerFactoryClass) {
						throw new Error("Star printer library not available");
					}
					const interfaces = get().selectedInterfaces;
					if (!interfaces.length) {
						const message = "No Star discovery interfaces configured; check react-native-star-io10 initialization";
						console.error(`[PrinterStore] ${message}`);
						throw new Error(message);
					}
					const newManager = await StarDeviceDiscoveryManagerFactoryClass.create(
						interfaces,
					);
					set({ manager: newManager, status: "initialized" });

					newManager.discoveryTime = get().discoveryTimeout;
					newManager.onPrinterFound = (printer: StarPrinter) => {
						const existing = get().discoveredPrinters;
						const isDuplicate = existing.some(
							(p) => p?.connectionSettings?.identifier === printer?.connectionSettings?.identifier,
						);
						if (!isDuplicate) {
							const printerId = getPrinterId(printer);
							const nextProfiles = { ...get().printerProfiles };
							if (printerId && !nextProfiles[printerId]) {
								nextProfiles[printerId] = getDefaultProfile(printer, 300);
							} else if (printerId) {
								nextProfiles[printerId] = {
									...nextProfiles[printerId],
									model: printer?.information?.model || nextProfiles[printerId].model,
								};
							}
							set({ discoveredPrinters: [...existing, printer], printerProfiles: nextProfiles });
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
				try {
					if (Platform.OS === "android") {
						const locOk = await ensureAndroidLocationServicesEnabled();
						if (!locOk) {
							set({
								status: "error",
								error:
									"Turn on Location (device switch) for Bluetooth printer discovery.",
							});
							return;
						}
					}

					const manager = get().manager;
					if (!manager) throw new Error("Manager not initialized");

					try {
						await manager.stopDiscovery();
					} catch {
						/* no active discovery */
					}

					await manager.startDiscovery();
					set({ status: "discovering" });

					const handle = setTimeout(async () => {
						await manager.stopDiscovery();
						const found = get().discoveredPrinters.length > 0;
						set({
							discoveryTimeoutHandle: null,
							status: found ? "discovered" : "error",
							error: found ? null : "No printers found",
						});

						// Auto-connect and assign the first discovered printer when no
						// printers are currently connected. This covers the initial boot
						// case and any reconnect-after-discovery scenario. Assigns the
						// printer to both register and kitchen roles and enables auto-print
						// and manual print for both, satisfying the "no manual config
						// needed" requirement.
						if (found && get().connectedPrinterIds.length === 0) {
							const firstPrinter = get().discoveredPrinters[0];
							const firstId = firstPrinter ? getPrinterId(firstPrinter) : null;
							if (firstId) {
								try {
									await get().connectPrinterById(firstId);
									get().setPrinterRolesForId(firstId, ["register", "kitchen"]);
									set({
										printerRouting: {
											autoPrintRoles: ["register", "kitchen"],
											manualPrintRoles: ["register", "kitchen"],
										},
									});
									useLogStore
										.getState()
										.info(`[PrinterStore] Auto-connected and assigned printer ${firstId}`);
									trackPosTelemetry("peripheral", "printer_auto_connected", firstId);
								} catch (autoConnectErr) {
									useLogStore
										.getState()
										.warn(
											`[PrinterStore] Auto-connect failed for ${firstId}: ${String(autoConnectErr)}`,
										);
									trackPosTelemetry(
										"peripheral",
										"printer_auto_connect_failed",
										String(autoConnectErr),
										{ printer_id: firstId },
									);
								}
							}
						}
					}, get().discoveryTimeout);
					set({ discoveryTimeoutHandle: handle });
				} catch (error) {
					set({ status: "error", error: error as string });
					throw new Error(error as string);
				}
			},

			scanAndroidBluetoothPrinters: async () => {
				if (Platform.OS !== "android") {
					throw new Error("Android bluetooth scan is only available on Android");
				}
				if (!AndroidBluetoothPrinterModule?.scanDevices) {
					throw new Error("Android Bluetooth scanner module unavailable");
				}
				set({ status: "scanning_bluetooth", error: null });
				const devices = await AndroidBluetoothPrinterModule.scanDevices({
					timeoutMs: get().discoveryTimeout,
					includePaired: true,
				});
				set({
					scannedBluetoothPrinters: devices || [],
					status: get().discoveredPrinters.length > 0 ? "discovered" : "initialized",
				});
			},

			addBluetoothPrinterByAddress: async (address: string, name?: string) => {
				if (!address || !InterfaceTypeEnum?.Bluetooth) return;
				if (Platform.OS === "android" && AndroidBluetoothPrinterModule?.pairDevice) {
					await AndroidBluetoothPrinterModule.pairDevice(address);
				}
				const existing = get().discoveredPrinters;
				if (existing.some((p: any) => getPrinterId(p) === address)) return;
				const printer = {
					connectionSettings: {
						interfaceType: InterfaceTypeEnum.Bluetooth,
						identifier: address,
						type: "Bluetooth",
					},
					information: { model: name || "Bluetooth Printer" },
				};
				const profiles = { ...get().printerProfiles };
				profiles[address] = profiles[address] || getDefaultProfile(printer, 300);
				const displayName = name || "Bluetooth Printer";
				const prevSaved = get().savedBluetoothPrinters;
				const savedBluetoothPrinters = prevSaved.some((p) => p.address === address)
					? prevSaved
					: [...prevSaved, { address, displayName }];
				set({
					discoveredPrinters: [...existing, printer as any],
					printerProfiles: profiles,
					savedBluetoothPrinters,
				});
				await get().discoverStarPrinters();
			},

			connectPrinterById: async (printerId: string) => {
				const printer = get().discoveredPrinters.find(
					(p: any) => getPrinterId(p) === printerId,
				);
				if (!printer) throw new Error("Printer not found");
				await withPrinter(printer, () => Promise.resolve());
				const connected = new Set(get().connectedPrinterIds);
				connected.add(printerId);
				set({ connectedPrinterIds: [...connected], status: "connected" });
			},

			disconnectPrinterById: (printerId: string) => {
				const connected = new Set(get().connectedPrinterIds);
				connected.delete(printerId);
				set({ connectedPrinterIds: [...connected] });
			},

			checkPrinterConnectivity: async () => {
				const connectedIds = [...get().connectedPrinterIds];

				// If no printers are supposed to be connected, kick off discovery so
				// the auto-connect logic in discoverStarPrinters can pick one up.
				if (connectedIds.length === 0) {
					if (get().manager && get().status !== "discovering") {
						void get().discoverStarPrinters();
					}
					return;
				}

				for (const id of connectedIds) {
					const printer = get().discoveredPrinters.find(
						(p: any) => getPrinterId(p) === id,
					);

					// Printer ID is tracked as connected but is no longer in the
					// discovered list (e.g. device reboot cleared it). Re-discover
					// so onPrinterFound re-populates the list and auto-connect can run.
					if (!printer) {
						useLogStore
							.getState()
							.warn(`[PrinterStore] Printer ${id} missing from discovered list — re-discovering`);
						trackPosTelemetry("peripheral", "printer_missing_from_discovery", id);
						// Drop from connected set so auto-connect can reclaim it.
						set({
							connectedPrinterIds: get().connectedPrinterIds.filter(
								(cid) => cid !== id,
							),
						});
						if (get().manager && get().status !== "discovering") {
							void get().discoverStarPrinters();
						}
						continue;
					}

					try {
						await withPrinter(printer, async (p) => {
							await p.getStatus();
						});
					} catch {
						const remaining = get().connectedPrinterIds.filter(
							(connectedId) => connectedId !== id,
						);
						set({ connectedPrinterIds: remaining });
						useLogStore
							.getState()
							.error(`[PrinterStore] Printer ${id} unreachable — attempting reconnect`);
						trackPosTelemetry("peripheral", "printer_unreachable", id);
						try {
							await get().connectPrinterById(id);
						} catch (reconnectError) {
							useLogStore
								.getState()
								.warn(
									`[PrinterStore] Reconnect failed for ${id}: ${String(reconnectError)}`,
								);
							trackPosTelemetry(
								"peripheral",
								"printer_reconnect_failed",
								String(reconnectError),
								{ printer_id: id },
							);
						}
					}
				}
			},

			setRoutingRoles: (key: keyof PrinterRouting, roles: PrinterRole[]) => {
				set({ printerRouting: { ...get().printerRouting, [key]: roles } });
			},

			captureReceipt: async () => {
				if (Platform.OS === "web") return "";
				return captureView(
					() => get().receiptRef,
					() => get().receiptReady,
				);
			},

			printReceipt: async (role: PrinterRole = "register", printerIdOverride?: string) => {
				if (Platform.OS === "web") return;

				const overridePrinter = printerIdOverride
					? get().discoveredPrinters.find((p: any) => getPrinterId(p) === printerIdOverride)
					: null;
				const targetPrinters = overridePrinter
					? [overridePrinter]
					: get().getPrintersForRole(role);

				if (targetPrinters.length === 0) {
					await get().captureReceipt();
					throw new Error("No printer selected");
				}

				if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
					throw new Error("Star printer library not available");
				}

				const uri = await get().captureReceipt();
				await sendImageToPrinters(
					uri,
					targetPrinters,
					get().getPrinterProfile,
					"receipt_manual",
				);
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
						const currentItem = get().printJobQueue[0];
						const currentOrder = currentItem.order;
						void useLogStore.getState().trackHealthSignal(
							buildPosSignal("print_queue_processing_started", {
								details: {
									order_id: currentOrder.order_id,
									source: currentItem.source,
								},
							}),
						);
						set({
							currentJobId: currentOrder.order_id,
							orderInQuestion: currentOrder,
							receiptReady: false,
							status: "printing",
						});

						await new Promise((r) => setTimeout(r, 500));

						try {
							const routing = get().printerRouting;
							const targetRoles = currentItem.source === "manual"
								? routing.manualPrintRoles
								: routing.autoPrintRoles;
							const printersById = new Map<string, StarPrinter>();
							for (const role of targetRoles) {
								for (const printer of get().getPrintersForRole(role)) {
									const id = getPrinterId(printer);
									if (id) printersById.set(id, printer);
								}
							}
							const targetPrinters = [...printersById.values()];
							if (targetPrinters.length === 0) throw new Error("No printer selected");

							// Capture the receipt image once, then fan out to routed role printers.
							const uri = await get().captureReceipt();
							await sendImageToPrinters(
								uri,
								targetPrinters,
								get().getPrinterProfile,
								"receipt_queue",
							);

							set((state) => ({ printJobQueue: state.printJobQueue.slice(1) }));
						} catch (error) {
							if (String(error).includes("No printer selected")) {
								set((state) => ({ printJobQueue: state.printJobQueue.slice(1) }));
								set({ status: "error", error: "No printer selected. Continuing queue." });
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
				const selectedPrinter = get().getPrintersForRole("register")[0];

				if (!selectedPrinter) throw new Error("No printer selected");
				if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
					throw new Error("Star printer library not available");
				}

				const drawerPrinterId = getPrinterId(selectedPrinter);
			void useLogStore.getState().trackHealthSignal(buildPosSignal("drawer_open_started", {
				details: { printer_id: drawerPrinterId },
			}));

				try {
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
						await printer.print(commands);
					});
				void useLogStore.getState().trackHealthSignal(buildPosSignal("drawer_open_succeeded", {
					details: { printer_id: drawerPrinterId },
				}));
				} catch (error) {
					const failureReason =
						error instanceof Error ? error.message : String(error);
				void useLogStore.getState().trackHealthSignal(buildPosSignal("drawer_open_failed", {
					failureReason,
					details: { printer_id: drawerPrinterId },
				}));
					throw error;
				}
			},

			printDrawerReport: async (data: DrawerReportData) => {
				if (Platform.OS === "web") return;
				set({ drawerReportData: data, drawerReportReady: false });
				try {
					const uri = await captureView(
						() => get().drawerReportRef,
						() => get().drawerReportReady,
					);

					const targetPrinters = get().getPrintersForRole("register");
					if (targetPrinters.length === 0) throw new Error("No printer selected");
					if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
						throw new Error("Star printer library not available");
					}

					await sendImageToPrinters(
						uri,
						targetPrinters,
						get().getPrinterProfile,
						"drawer_report",
					);
				} finally {
					set({ drawerReportData: null });
				}
			},

			printTest: async () => {
				if (Platform.OS === "web") return;

				const testOrder = require("../../universal/utils/testOrder.json") as Order;

				const connectedIds = new Set(get().connectedPrinterIds);
				const targetPrinters = get().discoveredPrinters.filter((p: any) =>
					connectedIds.has(getPrinterId(p)),
				);

				if (targetPrinters.length === 0) throw new Error("No connected printers");
				if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
					throw new Error("Star printer library not available");
				}

				set({ orderInQuestion: testOrder, receiptReady: false });

				try {
					const uri = await get().captureReceipt();
					await sendImageToPrinters(
						uri,
						targetPrinters,
						get().getPrinterProfile,
						"test_print",
					);
				} finally {
					set({ orderInQuestion: null });
				}
			},

			// --- Simple setters / getters ---

			setReceiptRef: (ref: RefObject<ViewShot>) => { set({ receiptRef: ref }); },
			setOrderInQuestion: (order: Order) => { set({ orderInQuestion: order }); },
			setReceiptReady: (ready: boolean) => { set({ receiptReady: ready }); },
			getOrderInQuestion: () => get().orderInQuestion,
			getDiscoveredPrinters: () => get().discoveredPrinters,

			getAssignedPrinterIds: (role: PrinterRole) => get().printerAssignments[role] || [],

			getPrintersForRole: (role: PrinterRole) => {
				const assignedIds = new Set(get().printerAssignments[role] || []);
				const connectedIds = new Set(get().connectedPrinterIds);
				return get().discoveredPrinters.filter((p: any) => {
					const id = getPrinterId(p);
					return assignedIds.has(id) && connectedIds.has(id);
				});
			},

			getConnectedPrinters: () => {
				const connected = new Set(get().connectedPrinterIds);
				return get().discoveredPrinters.filter((p: any) => connected.has(getPrinterId(p)));
			},

			getPrinterRouting: () => get().printerRouting,

			getPrinterProfile: (printerId: string) => {
				const profile = get().printerProfiles[printerId];
				if (profile) return profile;
				const printer = get().discoveredPrinters.find(
					(p: any) => getPrinterId(p) === printerId,
				);
				return getDefaultProfile(printer, 300);
			},

			togglePrinterRoleAssignment: (printerOrId: StarPrinter | string, role: PrinterRole) => {
				const printerId = typeof printerOrId === "string" ? printerOrId : getPrinterId(printerOrId);
				if (!printerId) return;
				const current = get().printerAssignments;
				const roleSet = new Set(current[role] || []);
				if (roleSet.has(printerId)) roleSet.delete(printerId); else roleSet.add(printerId);
				set({ printerAssignments: { ...current, [role]: [...roleSet] } });
			},

			setPrinterProfile: (printerOrId: StarPrinter | string, patch: Partial<PrinterProfile>) => {
				const printerId = typeof printerOrId === "string" ? printerOrId : getPrinterId(printerOrId);
				if (!printerId) return;
				const printer = typeof printerOrId === "string"
					? get().discoveredPrinters.find((p: any) => getPrinterId(p) === printerId)
					: printerOrId;
				const current = get().printerProfiles[printerId] || getDefaultProfile(printer, 300);
				set({
					printerProfiles: {
						...get().printerProfiles,
						[printerId]: { ...current, ...patch, updatedAt: new Date().toISOString() },
					},
				});
			},

			setPrinterRolesForId: (printerId: string, roles: PrinterRole[]) => {
				const registerSet = new Set(get().printerAssignments.register);
				const kitchenSet = new Set(get().printerAssignments.kitchen);
				if (roles.includes("register")) registerSet.add(printerId); else registerSet.delete(printerId);
				if (roles.includes("kitchen")) kitchenSet.add(printerId); else kitchenSet.delete(printerId);
				set({
					printerAssignments: {
						register: [...registerSet],
						kitchen: [...kitchenSet],
					},
				});
			},
		}),
		{
			name: "printer",
			storage: createJSONStorage(() => AsyncStorage),
			version: 3,
			partialize: (state) => ({
				printerAssignments: state.printerAssignments,
				printerRouting: state.printerRouting,
				printerProfiles: state.printerProfiles,
				connectedPrinterIds: state.connectedPrinterIds,
				savedBluetoothPrinters: state.savedBluetoothPrinters,
				discoveryTimeout: state.discoveryTimeout,
			}),
			migrate: (persistedState, fromVersion) => {
				const p = (persistedState as Record<string, unknown>) || {};
				if (fromVersion < 4) {
					return {
						...p,
						savedBluetoothPrinters: normalizeSavedBluetooth(
							p.savedBluetoothPrinters,
						),
						discoveryTimeout:
							typeof p.discoveryTimeout === "number" &&
								Number.isFinite(p.discoveryTimeout)
								? Math.min(120_000, Math.max(3_000, p.discoveryTimeout))
								: 10_000,
					};
				}
				return persistedState as Record<string, unknown>;
			},
			merge: (persistedState: any, currentState) => {
				const persisted = persistedState || {};
				const current = currentState as PrintState;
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
				const filterRoutingRoles = (
					roles: unknown,
					fallback: PrinterRole[],
				): PrinterRole[] => {
					if (!Array.isArray(roles)) return fallback;
					const filtered = roles.filter(
						(r): r is PrinterRole => r === "register" || r === "kitchen",
					);
					return filtered.length > 0 ? filtered : fallback;
				};
				const persistedRouting = persisted.printerRouting || {};
				const mergedRouting: PrinterRouting = {
					autoPrintRoles: filterRoutingRoles(
						persistedRouting.autoPrintRoles,
						DEFAULT_ROUTING.autoPrintRoles,
					),
					manualPrintRoles: filterRoutingRoles(
						persistedRouting.manualPrintRoles,
						DEFAULT_ROUTING.manualPrintRoles,
					),
				};
				const mergedProfiles = { ...(persisted.printerProfiles || {}) };
				const now = new Date().toISOString();
				for (const [id, profile] of Object.entries<any>(mergedProfiles)) {
					mergedProfiles[id] = {
						dpi: Number(profile?.dpi ?? DEFAULT_PROFILE_DPI),
						receiptWidth: Number(profile?.receiptWidth ?? 300),
						widthMm: Number(profile?.widthMm ?? DEFAULT_PRINTABLE_WIDTH_MM),
						imageScale: Number(profile?.imageScale ?? 1),
						model: profile?.model,
						updatedAt: profile?.updatedAt || now,
					} as PrinterProfile;
				}
				const savedBluetoothPrinters = normalizeSavedBluetooth(
					persisted.savedBluetoothPrinters,
				);
				const discoveryTimeout =
					typeof persisted.discoveryTimeout === "number" &&
						Number.isFinite(persisted.discoveryTimeout)
						? Math.min(120_000, Math.max(3_000, persisted.discoveryTimeout))
						: 10_000;
				const fromSaved = rebuildDiscoveredFromSavedBluetooth(savedBluetoothPrinters);
				return {
					...current,
					...persisted,
					printerAssignments: mergedAssignments,
					printerRouting: mergedRouting,
					printerProfiles: mergedProfiles,
					connectedPrinterIds: Array.isArray(persisted.connectedPrinterIds)
						? persisted.connectedPrinterIds
						: [],
					savedBluetoothPrinters,
					discoveryTimeout,
					discoveredPrinters: fromSaved,
				};
			},
		},
	),
);

// --- Exported hooks and actions ---

const setOrderInQuestion = (order: Order) =>
	usePrintStore.getState().setOrderInQuestion(order);

const useGetOrderInQuestion = () =>
	usePrintStore((state) => state.orderInQuestion);

const useGetStatus = () =>
	usePrintStore((state) => state.status);

const useGetPrinters = () =>
	usePrintStore((state) => state.discoveredPrinters);

const useGetPrinterAssignments = () =>
	usePrintStore((state) => state.printerAssignments);

const useGetPrinterProfiles = () =>
	usePrintStore((state) => state.printerProfiles);

const useGetPrinterRouting = () =>
	usePrintStore((state) => state.printerRouting);

const useGetConnectedPrinterIds = () =>
	usePrintStore((state) => state.connectedPrinterIds);

const useGetScannedBluetoothPrinters = () =>
	usePrintStore((state) => state.scannedBluetoothPrinters);

const useGetManager = () =>
	usePrintStore((state) => state.manager);

const useGetError = () =>
	usePrintStore((state) => state.error);

const useGetReceiptRef = () =>
	usePrintStore((state) => state.receiptRef);

const initializeManager = () =>
	usePrintStore.getState().initializeStarManager();

const printReceipt = () =>
	usePrintStore.getState().printReceipt();

const printTest = () => usePrintStore.getState().printTest();

const setPrinterRolesForId = (printerId: string, roles: PrinterRole[]) =>
	usePrintStore.getState().setPrinterRolesForId(printerId, roles);

const setPrinterProfile = (printerOrId: any, patch: Partial<PrinterProfile>) =>
	usePrintStore.getState().setPrinterProfile(printerOrId, patch);

const setRoutingRoles = (key: keyof PrinterRouting, roles: PrinterRole[]) =>
	usePrintStore.getState().setRoutingRoles(key, roles);

const setReceiptReady = (ready: boolean) =>
	usePrintStore.getState().setReceiptReady(ready);

const addToPrintQueue = (order: Order, manual = false) => {
	const state = usePrintStore.getState();
	const source: PrintJobSource = manual ? "manual" : "auto";

	if (!manual && state.printedOrderIds.has(order.order_id)) return;

	const isDuplicate = state.printJobQueue.some(
		(item) => item.order.order_id === order.order_id && item.source === source,
	);
	if (isDuplicate) return;

	void useLogStore.getState().trackHealthSignal(
		buildPosSignal("print_queue_called", {
			details: {
				order_id: order.order_id,
				source,
			},
		}),
	);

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
			printJobQueue: [...state.printJobQueue, { order, source }],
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
	useGetPrinterAssignments,
	useGetPrinterProfiles,
	useGetPrinterRouting,
	useGetConnectedPrinterIds,
	useGetScannedBluetoothPrinters,
	useGetManager,
	useGetError,
	initializeManager,
	printReceipt,
	printTest,
	useGetReceiptRef,
	setPrinterRolesForId,
	setPrinterProfile,
	setRoutingRoles,
	setReceiptReady,
	addToPrintQueue,
};

export default usePrintStore;
