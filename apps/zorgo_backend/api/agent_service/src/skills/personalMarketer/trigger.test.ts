import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreateMessageBlastJob = vi.fn();
const mockGetBoss = vi.fn();

vi.mock("@zorgo/backend", () => ({
	createMessageBlastJob: (...args: unknown[]) =>
		mockCreateMessageBlastJob(...args),
	getBoss: () => mockGetBoss(),
}));

import { onTrigger } from "./trigger";

function makeSupabaseMock(opts: {
	data: { personal_marketer_group: string } | null;
	error: { message: string } | null;
}) {
	return {
		from: () => ({
			select: () => ({
				eq: () => ({
					eq: () => ({
						maybeSingle: async () => ({
							data: opts.data,
							error: opts.error,
						}),
					}),
				}),
			}),
		}),
	};
}

describe("personalMarketer onTrigger", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockCreateMessageBlastJob.mockReset();
		process.env.MESSAGING_DRY_RUN = "true";
	});

	it("returns empty array when franchise is not opted in", async () => {
		const supabase = makeSupabaseMock({ data: null, error: null });
		const results = await onTrigger({
			supabase: supabase as never,
			franchiseId: 1,
			skillConfig: {},
			invokedBy: { type: "cron" },
		});
		expect(results).toEqual([]);
		expect(mockCreateMessageBlastJob).not.toHaveBeenCalled();
	});

	it("returns critical when franchise_marketing query fails", async () => {
		const supabase = makeSupabaseMock({
			data: null,
			error: { message: "permission denied" },
		});
		const results = await onTrigger({
			supabase: supabase as never,
			franchiseId: 42,
			skillConfig: {},
			invokedBy: { type: "cron" },
		});
		expect(results).toEqual([
			{
				franchiseId: 42,
				severity: "critical",
				skillData: { error: "permission denied" },
			},
		]);
		expect(mockCreateMessageBlastJob).not.toHaveBeenCalled();
	});

	it("returns critical when createMessageBlastJob throws", async () => {
		const supabase = makeSupabaseMock({
			data: { personal_marketer_group: "Regulars" },
			error: null,
		});
		mockCreateMessageBlastJob.mockRejectedValue(new Error("queue down"));

		const results = await onTrigger({
			supabase: supabase as never,
			franchiseId: 7,
			skillConfig: {},
			invokedBy: { type: "cron" },
		});

		expect(results).toEqual([
			{
				franchiseId: 7,
				severity: "critical",
				skillData: { targetGroup: "Regulars", error: "queue down" },
			},
		]);
	});

	it("returns info with blastId on success", async () => {
		const supabase = makeSupabaseMock({
			data: { personal_marketer_group: "BigBuyers" },
			error: null,
		});
		mockCreateMessageBlastJob.mockResolvedValue({
			blast: { id: "550e8400-e29b-41d4-a716-446655440000" },
			jobId: "job-1",
		});

		const results = await onTrigger({
			supabase: supabase as never,
			franchiseId: 99,
			skillConfig: {},
			invokedBy: { type: "cron" },
		});

		expect(results).toEqual([
			{
				franchiseId: 99,
				severity: "info",
				skillData: {
					targetGroup: "BigBuyers",
					blastId: "550e8400-e29b-41d4-a716-446655440000",
				},
			},
		]);

		expect(mockCreateMessageBlastJob).toHaveBeenCalledWith(
			expect.objectContaining({ supabase, getBoss: expect.any(Function) }),
			99,
			{
				type: "auto",
				targetGroup: "BigBuyers",
				dryRun: true,
			},
		);
	});
});
