import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import type { Logger as PinoLogger } from "pino";
import { createLog, type EventContext } from "../../universal/log";
import type { Service } from "../../universal/types/sources";

export { events } from "../../universal/log";
import { createBackendSupabase } from "../supabase";

const als = new AsyncLocalStorage<EventContext>();

const REQUEST_ID_HEADER = "x-request-id";

export function createBackendLog(service: Service, pino?: PinoLogger) {
	const client = createBackendSupabase(service);
	const baseLog = createLog({
		source: "backend",
		client,
		getContext: () => als.getStore() ?? {},
		onEmit: pino
			? ({ severity, name, payload, stack }) => {
					const fn = pino[severity] ?? pino.info;
					fn.call(pino, { event: name, payload, ...(stack ? { stack } : {}) }, name);
				}
			: undefined,
	});

	return Object.assign(baseLog, {
		/** Hono middleware: initializes per-request log context (request_id + source). */
		middleware(): MiddlewareHandler {
			return async (c, next) => {
				const request_id = c.req.header(REQUEST_ID_HEADER) ?? randomUUID();
				c.header(REQUEST_ID_HEADER, request_id);
				await als.run({ request_id }, next);
			};
		},
		/** Extend the current request's log context (e.g., franchise_id from a route param). */
		context(partial: Partial<EventContext>): void {
			const store = als.getStore();
			if (!store) return; // outside a request — silently no-op
			Object.assign(store, partial);
		},
		/** Run a function inside a fresh log context — for non-HTTP entry points (workers, schedulers). */
		run<R>(ctx: EventContext, fn: () => R): R {
			return als.run({ request_id: randomUUID(), ...ctx }, fn);
		},
	});
}

export type BackendLog = ReturnType<typeof createBackendLog>;
