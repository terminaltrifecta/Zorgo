import { z } from "zod";
import { build } from "../define";
import { HEALTH_STATUSES } from "../health";
import { PrintTimingsSchema } from "../../schemas";

const Status = z.enum(HEALTH_STATUSES);

export const device = build("device", {
	status_changed: z.object({
		from: Status.nullable(),
		to: Status,
		reason: z.string().nullable(),
	}),
	check_failed: z.object({
		check_key: z.string(),
		reason: z.string(),
	}),
	check_recovered: z.object({
		check_key: z.string(),
	}),

	// Device auth (DeviceStore)
	auth_failed: z.object({
		phase: z.enum(["init", "verify_403"]),
		reason: z.string(),
	}),
	connection_error: z.object({
		reason: z.string(),
	}),
	verified: z.object({
		device_id: z.number(),
	}),

	// Peripherals — printers (PrinterStore)
	printer_disconnected: z.object({
		printer_id: z.string(),
		reason: z.string(),
	}),
	print_failed: z.object({
		printer_id: z.string().nullable(), // null = confirmed no printer existed, never omitted
		job_type: z.string(),
		reason: z.string(),
		order_id: z.number().nullable(), // null for non-order jobs (drawer/monthly report, register action)
		timings: PrintTimingsSchema, // stage(s) not reached before failure are null
	}),
	// SDK-confirmed print success (printer.print() returned success) — mirrors
	// print_failed so every job outcome has a matching, comparable timing record.
	print_succeeded: z.object({
		printer_id: z.string().nullable(),
		job_type: z.string(),
		order_id: z.number().nullable(),
		timings: PrintTimingsSchema,
	}),

	// Peripherals — Stripe reader (StripeStore)
	reader_connected: z.object({
		reader_serial: z.string().nullable(),
	}),
	reader_disconnected: z.object({
		reader_serial: z.string().nullable(),
		reason: z.string(),
	}),
	reader_connect_failed: z.object({
		reader_serial: z.string().nullable(),
		reason: z.string(),
	}),

	// Order lifecycle
	order_received: z.object({
		orderId: z.number(),
		method_id: z.number().nullable(),
	}),
	order_acknowledged: z.object({
		orderId: z.number(),
		method_id: z.number().nullable(),
	}),
});
