import { beforeEach, describe, expect, it, vi } from "vitest";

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
import { makeFakePrinter } from "../store/PrinterUtils/__tests__/fixtures";

beforeEach(() => {
	PrinterStore.setState({ printers: new Map() });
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
});
