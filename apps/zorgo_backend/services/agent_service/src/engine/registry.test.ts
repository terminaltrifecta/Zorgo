import { describe, expect, it, vi } from "vitest";
import { ACTIONABLE_EVENTS } from "@zorgo/backend/log";
import { skills, getSkillsByEvent } from "./registry";

// The skills pull the @zorgo/backend barrel, and messaging/shortUrl.ts:8 builds a supabase
// client at module scope — so importing the registry needs these set even though this test
// never issues a query. Hoisted above the imports, and stubbed rather than mocking the whole
// barrel, which would hide the very trigger.events this test is here to read.
vi.hoisted(() => {
	process.env.SUPABASE_URL ??= "http://localhost:54321";
	process.env.SUPABASE_SECRET_KEY ??= "test-service-role-key";
});

// The registry pulls every skill, and skills reach lib/clients at module scope. Both
// `../../lib/clients` (from here) and `../../../lib/clients` (from a skill) resolve to the
// same file, so one mock covers all of them.
vi.mock("../../lib/clients", () => ({
	supabase: {},
	redis: {},
	resend: {},
	event: { info: () => {}, warn: () => {}, error: () => {} },
}));

/**
 * Actionable descriptors that no registered skill subscribes to yet. Every member costs a
 * pg-boss job per emit that fans out to nobody — `order.placed` and `inventory.stock_changed`
 * on every single order — so the list is deliberately explicit rather than derived.
 *
 * Shrinking it is the fix; growing it is a decision someone has to write down here.
 */
const NO_SUBSCRIBER_YET = new Set([
	// The customer receipt hangs off order.completed instead: no charge exists at placed-time.
	// Nothing else wants placed, so this is a candidate for dropping actionable() entirely.
	"order.placed",
	// A failed catering charge currently tells nobody. Wanted, not built.
	"order.catering.charge_failed",
	// inventoryAlert / ingredientUnitSetup / componentUnitSetup are commented out of the
	// registry, so all three inventory events land nowhere until they come back.
	"inventory.stock_changed",
	"inventory.ingredient_added",
	"inventory.component_added",
]);

describe("actionable events reach a skill", () => {
	const subscribed = new Set(
		Array.from(skills.values()).flatMap((skill) => skill.trigger.events ?? []),
	);

	// The producer side is pinned by events.test.ts ("no orphan strings"); this is its dual.
	// Without it, marking a descriptor actionable and forgetting the skill is invisible —
	// which is exactly the state five of the eight members were found in.
	it("every actionable event is subscribed or explicitly listed as not yet", () => {
		for (const name of ACTIONABLE_EVENTS) {
			expect(
				subscribed.has(name) || NO_SUBSCRIBER_YET.has(name),
				`${name} is actionable but no skill subscribes to it. Subscribe a skill, drop actionable(), or add it to NO_SUBSCRIBER_YET with a reason.`,
			).toBe(true);
		}
	});

	// Keeps the allowlist honest in the other direction: a name that has since been picked up
	// by a skill must leave the list rather than sit there reading as a known gap.
	it("nothing in NO_SUBSCRIBER_YET actually has a subscriber", () => {
		for (const name of NO_SUBSCRIBER_YET) {
			expect(
				subscribed.has(name),
				`${name} now has a subscriber — remove it from NO_SUBSCRIBER_YET.`,
			).toBe(false);
		}
	});

	// A stale entry for a descriptor that stopped being actionable is dead weight too.
	it("nothing in NO_SUBSCRIBER_YET has stopped being actionable", () => {
		for (const name of NO_SUBSCRIBER_YET) {
			expect(
				ACTIONABLE_EVENTS.has(name),
				`${name} is no longer actionable — remove it from NO_SUBSCRIBER_YET.`,
			).toBe(true);
		}
	});

	it("routes a subscribed event to the skill that declared it", () => {
		expect(getSkillsByEvent("order.catering.requested").map((s) => s.skillId)).toContain(
			"order-notifications",
		);
	});
});
