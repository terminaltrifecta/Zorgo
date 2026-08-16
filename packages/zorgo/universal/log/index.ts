import { z } from "zod";
import { apiFetch } from "../utils/api";
import type { Descriptor } from "./define";
import { api } from "./events";
import { SourceSchema } from "../types/sources";
import type { Source } from "../types/sources";

export { build, type Descriptor } from "./define";
export * from "./events";
export * from "./health";
export type { Source, Service } from "../types/sources";

export const EventSchema = z.object({
	id: z.number(),
	created_at: z.string(),
	severity: z.enum(["debug", "info", "warn", "error"]),
	event_name: z.string(),
	source: SourceSchema,
	service: z.string().nullable(),
	device_id: z.number().nullable(),
	session_id: z.string().nullable(),
	request_id: z.string().nullable(),
	franchise_id: z.number().nullable(),
	location_id: z.number().nullable(),
	user_id: z.string().nullable(),
	anonymous_id: z.string().nullable(),
	customer_id: z.number().nullable(),
	order_id: z.number().nullable(),
	payload: z.record(z.string(), z.unknown()),
	stack_trace: z.string().nullable(),
});
export type EventRow = z.infer<typeof EventSchema>;

export type Severity = "debug" | "info" | "warn" | "error";

type Payload<D extends Descriptor> = z.input<D["schema"]>;

export type EmitTrace = { request_id: string };

type Logger = {
	info: <D extends Descriptor>(d: D, payload: Payload<D>, trace?: EmitTrace) => void;
	warn: <D extends Descriptor>(d: D, payload: Payload<D>, trace?: EmitTrace) => void;
	error: <D extends Descriptor>(
		d: D,
		payload: Payload<D>,
		error?: unknown,
		trace?: EmitTrace,
	) => void;
};

const noContext: () => Partial<EventRow> = () => ({});

let _log: Logger | null = null;

// Universal proxy logger — auto-configured when any app calls createLog().
// Silent no-op until then (safe in SSR and tests).
export const log: Logger = new Proxy({} as Logger, {
	get(_, key: string) {
		return _log?.[key as keyof Logger] ?? (() => {});
	},
});

export type CreateLogOptions = {
	source: Source;
	getContext?: () => Partial<EventRow>;
	dev?: boolean;
};

export function createLog(opts: CreateLogOptions): Logger {
	const { source, getContext = noContext, dev = false } = opts;
	const emit = <D extends Descriptor>(
		severity: Severity,
		d: D,
		payload: Payload<D>,
		error?: unknown,
		trace?: EmitTrace,
	) => {
		const parsed = d.schema.safeParse(payload);
		if (!parsed.success) {
			console.error(
				`[log] invalid payload for ${d.name}:`,
				parsed.error.issues,
			);
			// Same reasoning as the backend logger: a dropped row is invisible otherwise, and
			// the client emitters are the ones that newly have to source franchiseId. The name
			// guard stops a self-referential loop.
			if (d.name !== api.log_invalid_payload.name)
				emit("error", api.log_invalid_payload, {
					event: d.name,
					issues: JSON.stringify(parsed.error.issues),
				});
			return;
		}
		const ctx = getContext();
		const stack =
			severity === "error"
				? (error instanceof Error ? error.stack : null) ?? new Error().stack ?? null
				: null;
		if (dev) {
			console.log(`[${severity}] ${d.name}`, parsed.data);
			return;
		}
		void apiFetch("/events", {
			method: "POST",
			body: JSON.stringify({
				severity,
				event_name:   d.name,
				source,
				session_id:   ctx.session_id   ?? null,
				request_id:   trace?.request_id ?? ctx.request_id ?? null,
				location_id:  ctx.location_id  ?? null,
				franchise_id: ctx.franchise_id ?? null,
				anonymous_id: ctx.anonymous_id ?? null,
				customer_id:  ctx.customer_id  ?? null,
				payload:      parsed.data,
				stack_trace:  stack,
			}),
		}).then((res) => {
			if (!res.ok) res.text().then((body) => console.error(`[log] POST /events ${res.status} for ${d.name}:`, body));
		}).catch((err) => {
			console.error(`[log] POST /events failed for ${d.name}:`, err);
		});
	};
	const logger: Logger = {
		info: (d, p, trace) => emit("info", d, p, undefined, trace),
		warn: (d, p, trace) => emit("warn", d, p, undefined, trace),
		error: (d, p, err, trace) => emit("error", d, p, err, trace),
	};
	_log = logger;
	return logger;
}
