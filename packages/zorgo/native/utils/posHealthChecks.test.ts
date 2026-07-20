import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// expo-file-system is the real disk boundary for the captured receipt tmpfile —
// faked here the same way queue.test.ts does, since PrinterStore pulls in queue.ts.
vi.mock("expo-file-system", () => ({
	File: vi.fn().mockImplementation((uri: string) => ({ uri, delete: () => {} })),
}));

// ReceiptStore pulls in the universal/store barrel just to resolve one export —
// not something these tests exercise. Same stub as queue.test.ts.
vi.mock("../../universal/store/ReceiptStore", () => ({
	default: { getState: () => ({ receipts: [] }) },
}));

// react-native-device-info is a native module boundary unrelated to what this test
// exercises (checkPrinterConnected never touches it) — stub it so importing
// posHealthChecks.ts doesn't require a native runtime.
vi.mock("react-native-device-info", () => ({
	default: { getBatteryLevel: async () => -1 },
}));

// posHealthChecks.ts also imports these stores for the other (untouched) checks in
// collectPosHealth. None of them are exercised by checkPrinterConnected — stub them
// so the module can load without pulling in unrelated native SDK boundaries
// (Stripe Terminal, etc.) that this test has no business depending on.
vi.mock("../../universal/store/DeviceStore", () => ({
	default: { getState: () => ({ status: "authenticated" }) },
}));
vi.mock("../../universal/store", () => ({
	MenuStore: { getState: () => ({ items: [], categories: [] }) },
	OrderStore: { getState: () => ({ orderListenerSubscribeStatus: null, location_id: null }) },
}));
vi.mock("../store/StripeStore", () => ({
	default: { getState: () => ({ connectedReader: null }) },
}));

import PrinterStore from "../store/PrinterStore";
import { checkPrinterConnected } from "./posHealthChecks";
import { PrintProcessor } from "../store/PrinterUtils/queue";
import { makeFakePrinter } from "../store/PrinterUtils/__tests__/fixtures";

beforeEach(() => {
	// PrintProcessor is a singleton — reset it, and point the store at the fresh
	// instance (checkPrinterConnected reaches it via PrinterStore.getState().processor,
	// which is otherwise only ever captured once at store creation).
	PrintProcessor.resetInstance();
	PrinterStore.setState({ printers: new Map(), processor: PrintProcessor.getInstance() });

	// checkPrinterConnected now kicks off the reconcile backoff loop on failure, which
	// schedules a real setTimeout when no printers are connected (true in every test
	// here) — fake timers so that timer is discarded at teardown instead of firing for
	// real 5s into whatever test happens to be running by then.
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("checkPrinterConnected", () => {
	it("marks a printer disconnected in PrinterStore when its real getDeviceStatus fails, even though cached state said connected", async () => {
		const printer = makeFakePrinter({
			getDeviceStatus: async () => ({ success: false, error: new Error("printer offline") }),
		});
		PrinterStore.getState().addPrinter(printer);
		expect(PrinterStore.getState().printers.get(printer.id)?.info.isConnnected.value).toBe(true);

		const healthy = await checkPrinterConnected();

		expect(healthy).toBe(false);
		const stored = PrinterStore.getState().printers.get(printer.id);
		expect(stored?.info.isConnnected.value).toBe(false);
		expect(stored?.info.status.value).toBe("disconnected");
	});

	it("stays healthy when a connected printer's real getDeviceStatus succeeds", async () => {
		const printer = makeFakePrinter({
			getDeviceStatus: async () => ({ success: true }),
		});
		PrinterStore.getState().addPrinter(printer);

		const healthy = await checkPrinterConnected();

		expect(healthy).toBe(true);
		expect(PrinterStore.getState().printers.get(printer.id)?.info.isConnnected.value).toBe(true);
	});

	it("kicks off the reconcile loop when a printer fails its live status check — not just when a print job fails", async () => {
		const printer = makeFakePrinter({
			getDeviceStatus: async () => ({ success: false, error: new Error("printer offline") }),
		});
		PrinterStore.getState().addPrinter(printer);

		const reconcileSpy = vi
			.spyOn(PrinterStore.getState(), "reconcilePrinters")
			.mockResolvedValue(undefined);

		await checkPrinterConnected();
		await vi.advanceTimersByTimeAsync(0);

		expect(reconcileSpy).toHaveBeenCalled();
	});

	it("drains the queue on every tick, not just when a printer just failed — this is the only thing that retries a job that failed while its printer stayed healthy the whole time", async () => {
		const printer = makeFakePrinter({ getDeviceStatus: async () => ({ success: true }) });
		PrinterStore.getState().addPrinter(printer);

		const processNextSpy = vi
			.spyOn(PrinterStore.getState().processor, "processNext")
			.mockResolvedValue(undefined);

		await checkPrinterConnected();

		expect(processNextSpy).toHaveBeenCalled();
	});
});
