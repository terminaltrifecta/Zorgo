import { order } from "./order";
import { inventory } from "./inventory";

export { order } from "./order";
export { inventory } from "./inventory";
export { payment } from "./payment";
export { device } from "./device";
export { api } from "./api";
export { website } from "./website";
export { integration } from "./integration";

/**
 * Descriptors that agent_service acts on. The backend logger enqueues an AGENT_EVENTS job
 * for these and only these — without the allowlist every `website.page_viewed` would write a
 * no-op job. Members are descriptors, not strings, so a typo fails to compile.
 *
 * `agent.test` is absent on purpose: nothing emits it through the logger, it is enqueued
 * directly by scripts/emit-agent-test.mjs.
 */
export const ACTIONABLE_EVENTS: ReadonlySet<string> = new Set([
	order.placed.name,
	order.completed.name,
	order.catering.requested.name,
	order.catering.confirmed.name,
	order.catering.charge_failed.name,
	inventory.stock_changed.name,
	inventory.ingredient_added.name,
	inventory.component_added.name,
]);
