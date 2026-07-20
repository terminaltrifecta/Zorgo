import type { Order, PrintOrderRequest } from "../../../../universal/interfaces";
import type { Printer } from "../Printer";

let orderSequence = 0;

export function makeOrder(overrides: Partial<Order> = {}): Order {
	orderSequence += 1;
	return {
		order_id: orderSequence,
		customer: { first_name: "Test", phone: "5555555555" },
		location_id: 1,
		method_id: 1,
		type_id: 1,
		time_placed: new Date(),
		items: [],
		order_status: 1,
		charges: [],
		...overrides,
	};
}

export function makeOrderRequest(overrides: Partial<PrintOrderRequest> = {}): PrintOrderRequest {
	return {
		requestType: "PrintOrderRequest",
		source: "manual",
		requestedStyle: "kitchen",
		order: makeOrder(),
		...overrides,
	};
}

/** A printer-shaped fake — the hardware SDK boundary is faked here, not PrinterStore/queue logic. */
export function makeFakePrinter(overrides: Partial<Printer> = {}): Printer {
	return {
		id: `printer-${Math.random().toString(36).slice(2, 8)}`,
		name: "Fake Printer",
		provider: "star",
		info: {
			isConnnected: { name: "isConnnected", type: "boolean", value: true },
			status: { name: "status", type: "readonly", value: "connected" },
			error: { name: "error", type: "readonly", value: null },
			acceptsAutoPrint: { name: "acceptsAutoPrint", type: "boolean", value: true },
			acceptsManualPrint: { name: "acceptsManualPrint", type: "boolean", value: true },
			receiptType: { name: "receiptType", type: "readonly", value: "kitchen" },
			acceptedCategoryIds: { name: "acceptedCategoryIds", type: "readonly", value: [] },
			model: { name: "model", type: "readonly", value: "TSP143" },
		},
		connect: async () => ({ success: true }),
		disconnect: async () => ({ success: true }),
		print: async () => ({ success: true }),
		openCashRegister: async () => ({ success: true }),
		getDeviceStatus: async () => ({ success: true }),
		...overrides,
	} as unknown as Printer;
}
