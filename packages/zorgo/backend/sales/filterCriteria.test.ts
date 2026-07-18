import { describe, expect, it } from "vitest";
import type { Place } from "@zorgo/universal";
import { classifyCandidate, type ClassifyCandidateInput } from "./filterCriteria";

type CandidatePlace = ClassifyCandidateInput["place"];

function basePlace(overrides: Partial<CandidatePlace> = {}): CandidatePlace {
	return {
		place_id: "place-1",
		name: "Amigos Street Tacos",
		types: ["restaurant", "food", "point_of_interest"],
		business_status: "OPERATIONAL",
		...overrides,
	};
}

describe("classifyCandidate", () => {
	it("survives an independent, operational, uncontacted restaurant", () => {
		const result = classifyCandidate({ place: basePlace() });
		expect(result).toEqual({ verdict: "survivor" });
	});

	it("rejects a known chain by name", () => {
		const result = classifyCandidate({
			place: basePlace({ name: "McDonald's" }),
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("chain");
		expect(result.reason).toContain("chain list");
	});

	it("rejects a chain match regardless of casing/punctuation variance", () => {
		const result = classifyCandidate({
			place: basePlace({ name: "starbucks coffee - downtown" }),
		});
		expect(result.verdict).toBe("reject");
		// Starbucks is in both the chain list and would also be a cafe type; chain
		// classification wins since the name check runs first.
		expect(result.category).toBe("chain");
	});

	it("rejects a coffee shop by Places type", () => {
		const result = classifyCandidate({
			place: basePlace({ name: "Java House", types: ["cafe", "food", "point_of_interest"] }),
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("coffee_shop");
	});

	it("rejects a temporarily closed business", () => {
		const result = classifyCandidate({
			place: basePlace({ business_status: "CLOSED_TEMPORARILY" }),
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("closed_business");
	});

	it("rejects a permanently closed business", () => {
		const result = classifyCandidate({
			place: basePlace({ business_status: "CLOSED_PERMANENTLY" }),
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("closed_business");
	});

	it("rejects an already-contacted lead (pipeline_stage != new)", () => {
		const result = classifyCandidate({
			place: basePlace(),
			existingLead: { pipeline_stage: "demoing", researched_at: null },
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("already_contacted");
	});

	it("does not reject a lead explicitly in the 'new' pipeline stage", () => {
		const result = classifyCandidate({
			place: basePlace(),
			existingLead: { pipeline_stage: "new", researched_at: null },
		});
		expect(result.verdict).toBe("survivor");
	});

	it("rejects an already-fresh lead researched within the placeholder 90-day window", () => {
		const now = new Date("2026-07-17T00:00:00Z");
		const researchedAt = new Date("2026-06-01T00:00:00Z").toISOString();
		const result = classifyCandidate({
			place: basePlace(),
			existingLead: { pipeline_stage: "new", researched_at: researchedAt },
			now,
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("already_fresh");
	});

	it("does not reject a lead researched outside the placeholder 90-day window", () => {
		const now = new Date("2026-07-17T00:00:00Z");
		const researchedAt = new Date("2025-01-01T00:00:00Z").toISOString();
		const result = classifyCandidate({
			place: basePlace(),
			existingLead: { pipeline_stage: "new", researched_at: researchedAt },
			now,
		});
		expect(result.verdict).toBe("survivor");
	});

	it("rejects a template-site-operator website", () => {
		const result = classifyCandidate({
			place: basePlace(),
			website: "https://amigos.owner.com/order",
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("template_site_operator");
	});

	it("matches template-site domains on exact hostname too", () => {
		const result = classifyCandidate({
			place: basePlace(),
			website: "https://owner.com",
		});
		expect(result.verdict).toBe("reject");
		expect(result.category).toBe("template_site_operator");
	});

	it("survives a restaurant with its own independent website", () => {
		const result = classifyCandidate({
			place: basePlace(),
			website: "https://www.amigosstreettacos.com",
		});
		expect(result.verdict).toBe("survivor");
	});

	it("does not throw on a malformed website value", () => {
		const result = classifyCandidate({
			place: basePlace(),
			website: "not-a-url",
		});
		expect(result.verdict).toBe("survivor");
	});

	it("prioritizes closed_business over other reject categories", () => {
		const result = classifyCandidate({
			place: basePlace({ name: "McDonald's", business_status: "CLOSED_PERMANENTLY" }),
		});
		expect(result.category).toBe("closed_business");
	});
});
