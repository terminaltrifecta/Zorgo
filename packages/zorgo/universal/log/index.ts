import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as defaultClient } from "../utils/supabase";
import type { Descriptor } from "./define";
import { SourceSchema } from "../types/sources";
import type { Source } from "../types/sources";

export { build, type Descriptor } from "./define";
export * as events from "./events";
export * from "./health";
export type { Source, Service } from "../types/sources";

export const EventSchema = z.object({
	id: z.number(),
	created_at: z.string(),
	severity: z.enum(["debug", "info", "warn", "error"]),
	event_name: z.string(),
	source: SourceSchema,
	device_id: z.number().nullable(),
	session_id: z.string().nullable(),
	request_id: z.string().nullable(),
	franchise_id: z.number().nullable(),
	location_id: z.number().nullable(),
	user_id: z.string().nullable(),
	payload: z.record(z.string(), z.unknown()),
	stack_trace: z.string().nullable(),
});
export type EventRow = z.infer<typeof EventSchema>;

export type EventContext = {
	device_id?: number | null;
	session_id?: string | null;
	request_id?: string | null;
	franchise_id?: number | null;
	location_id?: number | null;
	user_id?: string | null;
};

export type Severity = "debug" | "info" | "warn" | "error";

type Payload<D extends Descriptor> = z.input<D["schema"]>;

type Logger = {
	info: <D extends Descriptor>(d: D, payload: Payload<D>) => void;
	warn: <D extends Descriptor>(d: D, payload: Payload<D>) => void;
	error: <D extends Descriptor>(d: D, payload: Payload<D>, error?: Error) => void;
};

const noContext: () => EventContext = () => ({});

export type CreateLogOptions = {
	source: Source;
	getContext?: () => EventContext;
	client?: SupabaseClient;
	onEmit?: (e: { severity: Severity; name: string; payload: unknown; stack: string | null }) => void;
};

export function createLog(opts: CreateLogOptions): Logger {
	const { source, getContext = noContext, client = defaultClient, onEmit } = opts;
	const emit = <D extends Descriptor>(
		severity: Severity,
		d: D,
		payload: Payload<D>,
		error?: Error,
	) => {
		const parsed = d.schema.safeParse(payload);
		if (!parsed.success) {
			console.error(`[log] invalid payload for ${d.name}:`, parsed.error.issues);
			return;
		}
		const ctx = getContext();
		const stack =
			severity === "error" ? (error?.stack ?? new Error().stack ?? null) : null;
		onEmit?.({ severity, name: d.name, payload: parsed.data, stack });
		// ponytail: per-call supabase insert, swap to redis-batched endpoint if writes/sec become noisy.
		void client
			.from("events")
			.insert({
				severity,
				event_name: d.name,
				source,
				device_id: ctx.device_id ?? null,
				session_id: ctx.session_id ?? null,
				request_id: ctx.request_id ?? null,
				franchise_id: ctx.franchise_id ?? null,
				location_id: ctx.location_id ?? null,
				user_id: ctx.user_id ?? null,
				payload: parsed.data,
				stack_trace: stack,
			})
			.then(({ error: insertError }) => {
				if (insertError)
					console.error(`[log] insert failed for ${d.name}:`, insertError.message);
			});
	};
	return {
		info: (d, p) => emit("info", d, p),
		warn: (d, p) => emit("warn", d, p),
		error: (d, p, err) => emit("error", d, p, err),
	};
}
