import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SkillDefinition, SkillTriggerContext } from "./types";

const h = vi.hoisted(() => ({
	tablesQueried: [] as string[],
	configRow: null as { franchise_id: number; config: Record<string, unknown>; enabled?: boolean } | null,
	contexts: [] as SkillTriggerContext[],
	skills: new Map<string, SkillDefinition>(),
	/** queue name → the handler `registerTriggerWorkers` gave pg-boss for it. */
	handlers: new Map<string, (jobs: Array<{ data: unknown }>) => Promise<void>>(),
}));

const record = (skillId: string, alwaysOn?: true): SkillDefinition => ({
	skillId,
	skillName: skillId,
	description: "",
	version: 1,
	channel: "tech",
	...(alwaysOn && { alwaysOn }),
	trigger: { events: ["order.completed"] },
	onTrigger: async (context) => {
		h.contexts.push(context);
		return [];
	},
	buildAlert: () => null,
});

vi.mock("./registry", () => ({
	skills: h.skills,
	getSkillsByEvent: () => [],
}));

vi.mock("../../lib/clients", () => ({
	supabase: {
		from: (table: string) => {
			h.tablesQueried.push(table);
			// `.eq("enabled", true)` is the whole point of the disabled-row cases, so the
			// fake has to actually apply the filters rather than echo the row back.
			const filters: Array<[string, unknown]> = [];
			const match = () =>
				h.configRow &&
				filters.every(([col, val]) => !(col in h.configRow!) || (h.configRow as any)[col] === val)
					? h.configRow
					: null;
			const chain: any = {
				select: () => chain,
				eq: (col: string, val: unknown) => {
					filters.push([col, val]);
					return chain;
				},
				maybeSingle: () => Promise.resolve({ data: match(), error: null }),
				then: (resolve: any) => resolve({ data: match() ? [match()] : [], error: null }),
			};
			return chain;
		},
	},
}));

vi.mock("./alertManager", () => ({ dispatchAlert: vi.fn() }));
vi.mock("@zorgo/backend", () => ({ trackServerInteraction: vi.fn() }));
vi.mock("@zorgo/backend/messaging", () => ({
	getBoss: async () => ({
		createQueue: async () => {},
		work: async (queue: string, handler: (jobs: Array<{ data: unknown }>) => Promise<void>) => {
			h.handlers.set(queue, handler);
		},
	}),
	MessagingQueues: { AGENT_EVENTS: "agent-events" },
}));

import { registerTriggerWorkers, runAgentTriggerJob } from "./triggerWorker";

beforeEach(() => {
	h.tablesQueried.length = 0;
	h.contexts.length = 0;
	h.configRow = null;
	h.handlers.clear();
	h.skills.clear();
	h.skills.set("always", record("always", true));
	h.skills.set("normal", record("normal"));
});

const eventJob = { franchiseId: 7, invokedBy: { type: "event" as const, eventName: "order.completed", eventPayload: {} } };

describe("alwaysOn skills", () => {
	// A transactional obligation must not be switchable off by a missing or disabled config row.
	it("runs on an empty config without reading agent_skill_config at all", async () => {
		await runAgentTriggerJob("always", eventJob);

		expect(h.tablesQueried).toEqual([]);
		expect(h.contexts).toHaveLength(1);
		expect(h.contexts[0].franchiseId).toBe(7);
		expect(h.contexts[0].skillConfig).toEqual({});
	});

	it("runs even when the franchise has an explicitly disabled row", async () => {
		h.configRow = { franchise_id: 7, config: {}, enabled: false };
		await runAgentTriggerJob("always", eventJob);
		expect(h.contexts).toHaveLength(1);
	});

	it("still fans out over enabled franchises when the job names none", async () => {
		h.configRow = { franchise_id: 4, config: { a: 1 } };
		await runAgentTriggerJob("always", { invokedBy: eventJob.invokedBy });

		expect(h.tablesQueried).toEqual(["agent_skill_config"]);
		expect(h.contexts[0].franchiseId).toBe(4);
	});
});

describe("skills without alwaysOn", () => {
	it("still looks the config up", async () => {
		h.configRow = { franchise_id: 7, config: { send_hour: 9 } };
		await runAgentTriggerJob("normal", eventJob);

		expect(h.tablesQueried).toEqual(["agent_skill_config"]);
		expect(h.contexts[0].skillConfig).toEqual({ send_hour: 9 });
	});

	it("is stopped by an explicitly disabled row", async () => {
		h.configRow = { franchise_id: 7, config: {}, enabled: false };
		await runAgentTriggerJob("normal", eventJob);
		expect(h.contexts).toEqual([]);
	});
});

describe("queue workers", () => {
	// pg-boss marks the whole batch complete when the handler resolves, so a handler that
	// reads only jobs[0] discards the rest with no retry and no error. Default batch size
	// is 1 today, which is the only reason it has not lost an order notification yet.
	it("processes every job in a batch, not just the first", async () => {
		await registerTriggerWorkers();
		const handler = h.handlers.get("agent-always");

		await handler!([
			{ data: { franchiseId: 1, invokedBy: eventJob.invokedBy } },
			{ data: { franchiseId: 2, invokedBy: eventJob.invokedBy } },
			{ data: { franchiseId: 3, invokedBy: eventJob.invokedBy } },
		]);

		expect(h.contexts.map((c) => c.franchiseId)).toEqual([1, 2, 3]);
	});

	it("registers a worker per skill plus the fan-out consumer", async () => {
		await registerTriggerWorkers();
		expect([...h.handlers.keys()].sort()).toEqual(["agent-always", "agent-events", "agent-normal"]);
	});
});
