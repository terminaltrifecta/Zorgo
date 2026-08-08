import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import type { Logger as PinoLogger } from "pino";
import type { Descriptor } from "../../universal/log/define";
import type { EventRow, Severity } from "../../universal/log";
import type { Service } from "../../universal/types/sources";
import { z } from "zod";

export * from "../../universal/log/events";
import { api } from "../../universal/log/events";
import { emitAgentEvent } from "../messaging/emitAgentEvent";
import { createBackendSupabase } from "../supabase";

const als = new AsyncLocalStorage<Partial<EventRow>>();

const REQUEST_ID_HEADER = "x-request-id";

export function createBackendLog(service: Service, pino?: PinoLogger) {
	const client = createBackendSupabase(service);

	const emit = <D extends Descriptor>(
		severity: Severity,
		d: D,
		payload: z.input<D["schema"]>,
		error?: unknown,
	) => {
		const parsed = d.schema.safeParse(payload);
		if (!parsed.success) {
			console.error(`[log] invalid payload for ${d.name}:`, parsed.error.issues);
			// A dropped row is the failure mode of the whole event vocabulary and it does not
			// announce itself. Record it as an event so it is countable without a log grep.
			// The name guard is what stops a self-referential loop if this descriptor's own
			// payload were ever rejected.
			if (d.name !== api.log_invalid_payload.name)
				emit("error", api.log_invalid_payload, {
					event: d.name,
					issues: JSON.stringify(parsed.error.issues),
				});
			return;
		}
		// Enqueue before the log row: a failed `events` insert must never swallow the job.
		// ponytail: not atomic with the insert (nor with the DB write above it) — boss.send runs on
		// its own connection. A true transactional outbox needs pg access the supabase client lacks.
		if (d.actionable) {
			const scoped = parsed.data as { franchiseId: number; locationId?: number };
			void emitAgentEvent({
				eventName: d.name,
				franchiseId: scoped.franchiseId,
				locationId: scoped.locationId,
				payload: parsed.data as Record<string, unknown>,
			}).catch((err: Error) => {
				console.error(`[log] enqueue failed for ${d.name}:`, err.message);
				// The event is gone — pg-boss never got it, so no retry covers this. Same
				// reasoning as above: countable, not just greppable.
				emit("error", api.log_enqueue_failed, { event: d.name, message: err.message });
			});
		}

		const ctx = als.getStore() ?? {};
		const stack =
			severity === "error"
				? (error instanceof Error ? error.stack : null) ?? new Error().stack ?? null
				: null;
		if (pino) {
			const fn = pino[severity] ?? pino.info;
			fn.call(pino, { event: d.name, payload: parsed.data, ...(stack ? { stack } : {}) }, d.name);
		}
		void client
			.from("events")
			.insert({
				severity,
				event_name:   d.name,
				source:       "backend",
				service,
				device_id:    ctx.device_id    ?? null,
				session_id:   ctx.session_id   ?? null,
				request_id:   ctx.request_id   ?? null,
				franchise_id: ctx.franchise_id ?? null,
				location_id:  ctx.location_id  ?? null,
				user_id:      ctx.user_id      ?? null,
				anonymous_id: ctx.anonymous_id ?? null,
				customer_id:  ctx.customer_id  ?? null,
				// Lift the order correlation key from payload — the one per-event column.
				order_id:     (parsed.data as { orderId?: number }).orderId ?? null,
				payload:      parsed.data,
				stack_trace:  stack,
			})
			.then(({ error: insertError }) => {
				if (insertError) console.error(`[log] insert failed for ${d.name}:`, insertError.message);
			});
	};

	return {
		info: <D extends Descriptor>(d: D, payload: z.input<D["schema"]>) => emit("info", d, payload),
		warn: <D extends Descriptor>(d: D, payload: z.input<D["schema"]>) => emit("warn", d, payload),
		error: <D extends Descriptor>(d: D, payload: z.input<D["schema"]>, error?: unknown) => emit("error", d, payload, error),

		middleware(): MiddlewareHandler {
			return async (c, next) => {
				const request_id = c.req.header(REQUEST_ID_HEADER) ?? randomUUID();
				c.header(REQUEST_ID_HEADER, request_id);
				await als.run({ request_id }, next);
			};
		},

		context(partial: Partial<EventRow>): void {
			const store = als.getStore();
			if (!store) return;
			Object.assign(store, partial);
		},

		run<R>(ctx: Partial<EventRow>, fn: () => R): R {
			return als.run({ request_id: randomUUID(), ...ctx }, fn);
		},
	};
}

export type BackendLog = ReturnType<typeof createBackendLog>;
