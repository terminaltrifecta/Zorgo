import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ReceiptStore pulls in the universal/store barrel (unrelated stores) just to
// resolve one export. Not something these tests exercise.
vi.mock("../../../universal/store/ReceiptStore", () => ({
	default: { getState: () => ({ receipts: [] }) },
}));

// universal/log is a real network-calling boundary (POSTs to a backend) — fake it
// so tests can assert on what gets logged without a real server.
vi.mock("../../../universal/log", () => ({
	log: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
	device: { print_failed: "device.print_failed" },
}));

// expo-file-system is the real disk boundary for the captured receipt tmpfile.
const { deleteFile } = vi.hoisted(() => ({ deleteFile: vi.fn() }));
vi.mock("expo-file-system", () => ({
	File: vi.fn().mockImplementation((uri: string) => ({ uri, delete: () => deleteFile(uri) })),
}));

import PrinterStore from "../PrinterStore";
import { PrintProcessor } from "./queue";
import { log } from "../../../universal/log";
import { makeFakePrinter, makeOrderRequest } from "./__tests__/fixtures";

beforeEach(() => {
	PrinterStore.setState({
		printers: new Map(),
		jobs: new Map(),
		currentJobId: null,
		isProcessing: false,
	});

	// PrintProcessor is a singleton; reset it so a leftover reconcile timer or
	// capture-timeout handle from one test can't affect the next.
	PrintProcessor.resetInstance();

	vi.mocked(log.warn).mockClear();
	vi.mocked(log.error).mockClear();
	deleteFile.mockClear();
});

describe("PrintProcessor.enqueue", () => {
	it("still creates a job when no printer is connected, instead of dropping the request", () => {
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest();

		processor.enqueue(request);

		const jobs = Array.from(PrinterStore.getState().jobs.values());
		expect(jobs).toHaveLength(1);
		expect(jobs[0].status).toBe("pending");
	});

	it("logs a warning-severity event once when no printer can be resolved for the request", () => {
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest();

		processor.enqueue(request);

		expect(log.warn).toHaveBeenCalledTimes(1);
		expect(log.warn).toHaveBeenCalledWith(
			"device.print_failed",
			expect.objectContaining({ printer_id: null, reason: "no_printer_available" })
		);
	});
});

describe("PrintProcessor routes manual vs auto requests to the right printers", () => {
	it("routes a manual kitchen reprint to a printer that only accepts manual prints", () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter();
		printer.info.acceptsAutoPrint.value = false;
		printer.info.acceptsManualPrint.value = true;
		PrinterStore.getState().addPrinter(printer);

		processor.enqueue(makeOrderRequest({ source: "manual", requestedStyle: "kitchen" }));

		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.targetPrinterId).toBe(printer.id);
	});

	it("does NOT route an auto-triggered print to a printer that only accepts manual prints — this is why the OrderInfoModal reprint button must use source: manual, not autoPrintOrder", () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter();
		printer.info.acceptsAutoPrint.value = false;
		printer.info.acceptsManualPrint.value = true;
		PrinterStore.getState().addPrinter(printer);

		processor.enqueue(makeOrderRequest({ source: "auto", requestedStyle: "kitchen" }));

		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.targetPrinterId).toBeNull();
	});
});

describe("PrintProcessor fails a job over to a different printer instead of being stuck on a dead one", () => {
	it("re-targets a job to a newly-available printer once its originally-assigned printer goes down", async () => {
		const processor = PrintProcessor.getInstance();
		const printerA = makeFakePrinter();
		PrinterStore.getState().addPrinter(printerA);
		await PrinterStore.getState().connectPrinter(printerA.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.targetPrinterId).toBe(printerA.id);

		// Capture fails so the job settles (isProcessing releases) instead of
		// sitting stuck mid-flight — the job itself persists either way now.
		processor.notifyStepUpdate(job.id, "capture", "failure", null, new Error("capture failed"));

		// A goes down for good — no reconnect coming.
		PrinterStore.getState().updatePrinter(printerA.id, {
			isConnnected: { name: "isConnnected", type: "boolean", value: false },
		});

		// B shows up and can serve the same job.
		const printerB = makeFakePrinter();
		PrinterStore.getState().addPrinter(printerB);
		await PrinterStore.getState().connectPrinter(printerB.id);

		expect(PrinterStore.getState().jobs.get(job.id)?.targetPrinterId).toBe(printerB.id);
	});
});

describe("PrintProcessor lazy printer resolution", () => {
	it("resolves and starts processing a pending job once a matching printer connects", async () => {
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest({ requestedStyle: "kitchen" });
		processor.enqueue(request);

		let job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.targetPrinterId).toBeNull();

		const printer = makeFakePrinter();
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		job = PrinterStore.getState().jobs.get(job.id)!;
		expect(job.targetPrinterId).toBe(printer.id);
		expect(job.status).toBe("capturing");
	});
});

describe("PrintProcessor failure logging", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("logs an error event with order_id when an unresolved job expires", async () => {
		vi.useFakeTimers();
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest();
		processor.enqueue(request);

		vi.advanceTimersByTime(31 * 60 * 1000);
		await processor.processNext();

		expect(log.error).toHaveBeenCalledWith(
			"device.print_failed",
			expect.objectContaining({
				printer_id: null,
				reason: "expired",
				order_id: request.order.order_id,
			}),
			expect.anything()
		);
	});
});

describe("PrintProcessor terminal cleanup", () => {
	it("removes the job and deletes its captured tmpfile once it reaches a terminal state", async () => {
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest({ requestedStyle: "kitchen" });
		processor.enqueue(request);

		const printer = makeFakePrinter();
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.status).toBe("capturing");

		const uri = "file:///tmp/receipt-123.png";
		processor.notifyStepUpdate(job.id, "capture", "success", uri);
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(PrinterStore.getState().jobs.has(job.id)).toBe(false);
		expect(deleteFile).toHaveBeenCalledWith(uri);
	});
});

describe("PrintProcessor connectivity arbitration on failure", () => {
	it("does NOT mark the printer disconnected when a capture timeout fires — the printer was never contacted", async () => {
		vi.useFakeTimers();
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter();
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		vi.advanceTimersByTime(16_000); // past the 15s capture timeout

		expect(PrinterStore.getState().printers.get(printer.id)?.info.isConnnected.value).toBe(true);
		vi.useRealTimers();
	});

	it("does NOT mark the printer disconnected when a capture failure is reported by the UI — printer never contacted", async () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter();
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];

		processor.notifyStepUpdate(job.id, "capture", "failure", null, new Error("view render failed"));

		expect(PrinterStore.getState().printers.get(printer.id)?.info.isConnnected.value).toBe(true);
	});

	it("does NOT mark the printer disconnected when print() fails but a live device-status check says the printer is fine (e.g. a paper jam)", async () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter({
			print: async () => ({ success: false, error: new Error("paper jam") }),
			getDeviceStatus: async () => ({ success: true }),
		});
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];

		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r.png");
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(PrinterStore.getState().printers.get(printer.id)?.info.isConnnected.value).toBe(true);
		expect(log.error).toHaveBeenCalledWith(
			"device.print_failed",
			expect.objectContaining({ reason: "paper jam" }),
			expect.anything()
		);
	});

	it("marks the printer disconnected when print() fails AND a live device-status check confirms it's actually gone", async () => {
		const processor = PrintProcessor.getInstance();
		let connectAttempts = 0;
		const printer = makeFakePrinter({
			print: async () => ({ success: false, error: new Error("connection lost") }),
			getDeviceStatus: async () => ({ success: false, error: new Error("unreachable") }),
			// Connects fine the first time (initial setup below), but a genuinely gone
			// printer fails every reconnect attempt after that — otherwise the reconcile
			// loop this same failure triggers would immediately "fix" it again.
			connect: async () => {
				connectAttempts += 1;
				return connectAttempts === 1
					? { success: true }
					: { success: false, error: new Error("unreachable") };
			},
		});
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];

		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r.png");
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(PrinterStore.getState().printers.get(printer.id)?.info.isConnnected.value).toBe(false);
	});
});

describe("PrintProcessor retries jobs that failed for a reason other than disconnection", () => {
	it("keeps a failed job in the queue instead of deleting it — a paper jam isn't a dead end", async () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter({
			print: async () => ({ success: false, error: new Error("paper jam") }),
			getDeviceStatus: async () => ({ success: true }),
		});
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];

		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r.png");
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(PrinterStore.getState().jobs.get(job.id)?.status).toBe("failed");
	});

	it("succeeds on a later drain after failing once, with the printer connected the whole time", async () => {
		const processor = PrintProcessor.getInstance();
		let printAttempts = 0;
		const printer = makeFakePrinter({
			print: async () => {
				printAttempts += 1;
				return printAttempts === 1
					? { success: false, error: new Error("paper jam") }
					: { success: true };
			},
			getDeviceStatus: async () => ({ success: true }),
		});
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];

		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r.png");
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(PrinterStore.getState().jobs.get(job.id)?.status).toBe("failed");

		// Simulate the next drain — a health-check tick, a reconnect, another
		// enqueue — nothing job-specific, just processNext running again.
		await processor.processNext();
		// re-capture for the retry attempt (a fresh capture happens each retry)
		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r2.png");
		await new Promise((resolve) => setTimeout(resolve, 0));

		// completed jobs are deleted (existing terminal-cleanup behavior) — a
		// second, successful print() call is the real proof the retry happened.
		expect(printAttempts).toBe(2);
		expect(PrinterStore.getState().jobs.has(job.id)).toBe(false);
	});
});

describe("PrintProcessor background reconcile", () => {
	it("triggers the reconcile loop when a job is queued with no printer available, without needing a job to fail first", async () => {
		const processor = PrintProcessor.getInstance();
		const reconcileSpy = vi
			.spyOn(PrinterStore.getState(), "reconcilePrinters")
			.mockResolvedValue(undefined);

		const request = makeOrderRequest();
		processor.enqueue(request);
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(reconcileSpy).toHaveBeenCalled();
	});
});

describe("PrintProcessor category filtering", () => {
	it("logs a warning and does not silently drop the request when a printer's category filter excludes every item", () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter({
			info: {
				...makeFakePrinter().info,
				acceptedCategoryIds: { name: "acceptedCategoryIds", type: "readonly", value: [999] },
			},
		} as any);
		PrinterStore.getState().addPrinter(printer);
		PrinterStore.getState().updatePrinter(printer.id, {
			isConnnected: { name: "isConnnected", type: "boolean", value: true },
			acceptedCategoryIds: { name: "acceptedCategoryIds", type: "readonly", value: [999] },
		});

		const request = makeOrderRequest({
			requestedStyle: "kitchen",
			order: { ...makeOrderRequest().order, items: [{ item_id: 1, base_item_id: 1, name: "Taco", quantity: 1, price: 5, category_id: 1 }] },
		});
		processor.enqueue(request);

		expect(PrinterStore.getState().jobs.size).toBe(0);
		expect(log.warn).toHaveBeenCalledWith(
			"device.print_failed",
			expect.objectContaining({ reason: "no_matching_category_items" })
		);
	});

	it("skips a candidate printer on lazy retarget if its category filter would drop the whole order", async () => {
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest({
			requestedStyle: "kitchen",
			order: { ...makeOrderRequest().order, items: [{ item_id: 1, base_item_id: 1, name: "Taco", quantity: 1, price: 5, category_id: 1 }] },
		});
		processor.enqueue(request);
		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.targetPrinterId).toBeNull();

		// Only a category-restricted printer becomes available — it should NOT be assigned.
		const restricted = makeFakePrinter();
		PrinterStore.getState().addPrinter(restricted);
		PrinterStore.getState().updatePrinter(restricted.id, {
			acceptedCategoryIds: { name: "acceptedCategoryIds", type: "readonly", value: [999] },
		});
		await PrinterStore.getState().connectPrinter(restricted.id);
		expect(PrinterStore.getState().jobs.get(job.id)?.targetPrinterId).toBeNull();
	});
});

describe("PrintProcessor duplicate-request dedupe", () => {
	it("does not enqueue a second job for the same order while one has failed and is still retryable", async () => {
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter({
			print: async () => ({ success: false, error: new Error("paper jam") }),
			getDeviceStatus: async () => ({ success: true }),
		});
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		const request = makeOrderRequest({ requestedStyle: "kitchen" });
		processor.enqueue(request);
		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r.png");
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(PrinterStore.getState().jobs.get(job.id)?.status).toBe("failed");

		processor.enqueue(request);
		expect(PrinterStore.getState().jobs.size).toBe(1);
	});
});

describe("PrintProcessor hung SDK call timeout", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("fails a job whose print() call never resolves, instead of leaving the queue stuck forever", async () => {
		vi.useFakeTimers();
		const processor = PrintProcessor.getInstance();
		const printer = makeFakePrinter({
			print: () => new Promise(() => { }), // never resolves
			getDeviceStatus: async () => ({ success: true }),
		});
		PrinterStore.getState().addPrinter(printer);
		await PrinterStore.getState().connectPrinter(printer.id);

		processor.enqueue(makeOrderRequest({ requestedStyle: "kitchen" }));
		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		processor.notifyStepUpdate(job.id, "capture", "success", "file:///tmp/r.png");
		await Promise.resolve();

		expect(PrinterStore.getState().isProcessing).toBe(true);
		await vi.advanceTimersByTimeAsync(30_000);

		expect(PrinterStore.getState().isProcessing).toBe(false);
		expect(PrinterStore.getState().jobs.get(job.id)?.status).toBe("failed");
	});
});

describe("PrintProcessor job expiry", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("expires a pending job after 30 minutes, regardless of attempt count", async () => {
		const processor = PrintProcessor.getInstance();
		const request = makeOrderRequest();
		processor.enqueue(request);

		const job = Array.from(PrinterStore.getState().jobs.values())[0];
		expect(job.status).toBe("pending");

		vi.advanceTimersByTime(31 * 60 * 1000);
		await processor.processNext();

		// Expiry is terminal — the job is removed from the queue (behavior verified
		// in "PrintProcessor terminal cleanup"), not left sitting as "failed".
		expect(PrinterStore.getState().jobs.has(job.id)).toBe(false);
	});
});
