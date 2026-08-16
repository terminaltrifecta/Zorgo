import { descriptorsIn } from "../define";
import { order } from "./order";
import { inventory } from "./inventory";
import { payment } from "./payment";
import { device } from "./device";
import { api } from "./api";
import { website } from "./website";
import { integration } from "./integration";

export { order } from "./order";
export { inventory } from "./inventory";
export { payment } from "./payment";
export { device } from "./device";
export { api } from "./api";
export { website } from "./website";
export { integration } from "./integration";

/**
 * Descriptors that agent_service acts on. The backend logger enqueues an AGENT_EVENTS job
 * for these and only these — without the allowlist every `website.page_viewed` would write
 * a no-op job.
 *
 * Derived from the trees rather than hand-listed: actionability is declared with
 * `actionable()` next to the schema, so the two cannot drift. `emit()` reads
 * `descriptor.actionable` directly; this set exists for the reconciliation test in
 * agent_service that checks every member reaches a subscribed skill.
 *
 * `agent.test` is absent on purpose: nothing emits it through the logger, it is enqueued
 * directly by scripts/emit-agent-test.mjs.
 */
export const ACTIONABLE_EVENTS: ReadonlySet<string> = new Set(
	descriptorsIn([order, inventory, payment, device, api, website, integration])
		.filter((d) => d.actionable)
		.map((d) => d.name),
);
