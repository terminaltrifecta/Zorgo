import { describe, expect, it } from "vitest";
import { fetchFranchiseBranding } from "./branding";

/** Captures the select string so the design_id join can be asserted, and replays one row. */
function fakeSupabase(row: unknown) {
	const calls: string[] = [];
	const supabase = {
		from: () => ({
			select: (columns: string) => {
				calls.push(columns);
				return {
					eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }),
				};
			},
		}),
	} as any;
	return { supabase, calls };
}

describe("fetchFranchiseBranding", () => {
	it("resolves branding through franchise_branding.franchise_id, not franchises.design_id", async () => {
		const { supabase, calls } = fakeSupabase({
			franchise_id: 7,
			name: "Amigos",
			franchise_branding: { primary: "#ff0000" },
		});

		const { branding } = await fetchFranchiseBranding(7, supabase);

		expect(calls[0]).toContain("franchise_branding!franchise_designs_franchise_id_fkey");
		expect(calls[0]).not.toContain("franchises_design_id_fkey");
		expect(branding.primary).toBe("#ff0000");
	});

	// A franchise created without a manager_id never gets design_id back-filled (the
	// update is RLS-denied and returns no error), so the join must not depend on it.
	it("serves real branding when design_id was never back-filled", async () => {
		const { supabase } = fakeSupabase({
			franchise_id: 16,
			name: "Maverick's Pizza Hangar",
			design_id: null,
			franchise_branding: { primary: "#FF4B4B", backgroundBase: "#1E1E24", fontFamily: "Oswald" },
		});

		const { branding } = await fetchFranchiseBranding(16, supabase);

		expect(branding.primary).toBe("#FF4B4B");
		expect(branding.fontFamily).toBe("Oswald");
	});

	it("unwraps the embed when postgrest returns it as an array", async () => {
		const { supabase } = fakeSupabase({
			franchise_id: 7,
			name: "Amigos",
			franchise_branding: [{ primary: "#00ff00" }],
		});

		const { branding } = await fetchFranchiseBranding(7, supabase);

		expect(branding.primary).toBe("#00ff00");
	});

	it("falls back to the shared defaults when the franchise has no design yet", async () => {
		const { supabase } = fakeSupabase({ franchise_id: 7, name: "Amigos", franchise_branding: null });

		const { franchise, franchiseName, branding } = await fetchFranchiseBranding(7, supabase);

		expect(franchise).not.toBeNull();
		expect(franchiseName).toBe("Amigos");
		expect(branding.primary).toBe("#9943E9");
	});

	it("reports a missing franchise as null rather than throwing", async () => {
		const { supabase } = fakeSupabase(null);

		const { franchise, franchiseName, branding } = await fetchFranchiseBranding(99, supabase);

		expect(franchise).toBeNull();
		expect(franchiseName).toBe("Restaurant");
		expect(branding.primary).toBe("#9943E9");
	});

	it("names an unnamed franchise rather than emailing an empty brand", async () => {
		const { supabase } = fakeSupabase({ franchise_id: 7, franchise_branding: null });
		expect((await fetchFranchiseBranding(7, supabase)).franchiseName).toBe("Restaurant");
	});
});
