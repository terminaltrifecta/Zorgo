import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { cellToLatLng, getHexagonEdgeLengthAvg, latLngToCell } from "h3-js";
import {
	COST_PER_RESTAURANT_RESEARCH,
	H3_RESOLUTION,
	isBlockStale,
	REJECT_FILTER_VERSION,
	type Place,
	type Lead,
	type SalesBlock,
} from "@zorgo/universal";
import { classifyCandidate } from "@zorgo/backend/sales/filterCriteria";
import { fetchNearbyRestaurants } from "@zorgo/backend/maps/googlePlaces";
import { supabase } from "../../lib/clients";
import { paginate } from "../../lib/pagination";
import { enqueueEligibilityResearch } from "../sales/producer";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

// ---------------------------------------------------------------------------
// GET /leads — paginated lead list
// ---------------------------------------------------------------------------

const paginationSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

app.get("/leads", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = paginationSchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
	if (!parsed.success) return c.json({ error: "Invalid query" }, 400);
	const { page, pageSize } = parsed.data;

	const result = await paginate<Lead>(
		page,
		pageSize,
		async (limit, offset) => {
			const { data, error } = await supabase
				.from("leads")
				.select("*")
				.order("created_at", { ascending: false })
				.range(offset, offset + limit - 1);
			if (error) throw new Error(error.message);
			return (data ?? []) as Lead[];
		},
		async () => {
			const { count, error } = await supabase
				.from("leads")
				.select("*", { count: "exact", head: true });
			if (error) throw new Error(error.message);
			return count ?? 0;
		},
	);

	return c.json(result);
});

app.patch("/leads/:id", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const id = c.req.param("id");
	const body = await c.req.json();

	const patchSchema = z.object({
		pipeline_stage: z.enum(["new", "contacted", "demoing", "won", "lost"]).optional(),
		assigned_rep: z.string().uuid().nullable().optional(),
	});
	const parsed = patchSchema.safeParse(body);
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { data, error } = await supabase
		.from("leads")
		.update(parsed.data)
		.eq("id", id)
		.select("*")
		.single();

	if (error) return c.json({ error: error.message }, 500);
	return c.json(data);
});

app.delete("/leads", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const body = await c.req.json().catch(() => ({}));
	const parsed = z.object({ ids: z.array(z.string().uuid()).min(1) }).safeParse(body);
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { error } = await supabase.from("leads").delete().in("id", parsed.data.ids);
	if (error) return c.json({ error: error.message }, 500);
	return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// GET /blocks — sales_blocks by ids (no RLS, service-role only — this route is
// the only way a browser client can read block state for the map)
// ---------------------------------------------------------------------------

const blocksQuerySchema = z.object({
	ids: z.string().min(1).transform((s) => s.split(",")),
});

const UNCONVERTED_STAGES = new Set(["new", "contacted", "demoing"]);

app.get("/blocks", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = blocksQuerySchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
	if (!parsed.success) return c.json({ error: "Invalid query" }, 400);
	const ids = parsed.data.ids;

	const [blocksRes, leadsRes, locationsRes] = await Promise.all([
		supabase.from("sales_blocks").select("*").in("id", ids),
		supabase.from("leads").select("block_id, pipeline_stage").in("block_id", ids),
		supabase.from("locations").select("lat, lng").not("lat", "is", null).not("lng", "is", null),
	]);
	if (blocksRes.error) return c.json({ error: blocksRes.error.message }, 500);
	if (leadsRes.error) return c.json({ error: leadsRes.error.message }, 500);
	if (locationsRes.error) return c.json({ error: locationsRes.error.message }, 500);

	const opportunityCounts = new Map<string, number>();
	const acquisitionCounts = new Map<string, number>();
	const bump = (map: Map<string, number>, id: string) => map.set(id, (map.get(id) ?? 0) + 1);

	for (const lead of leadsRes.data ?? []) {
		if (!lead.block_id) continue;
		if (lead.pipeline_stage === "won") bump(acquisitionCounts, lead.block_id);
		else if (UNCONVERTED_STAGES.has(lead.pipeline_stage ?? "")) bump(opportunityCounts, lead.block_id);
	}

	const idSet = new Set(ids);
	for (const location of locationsRes.data ?? []) {
		const blockId = latLngToCell(location.lat as number, location.lng as number, H3_RESOLUTION);
		if (idSet.has(blockId)) bump(acquisitionCounts, blockId);
	}

	const rows: SalesBlock[] = (blocksRes.data ?? []).map((row) => ({
		...(row as SalesBlock),
		opportunity_count: opportunityCounts.get(row.id) ?? 0,
		acquisition_count: acquisitionCounts.get(row.id) ?? 0,
	}));

	return c.json({ rows });
});

// ---------------------------------------------------------------------------
// POST /preview — block scan + reject filter, non-mutating (ZOR-360)
// ---------------------------------------------------------------------------

const previewBodySchema = z.object({
	blockIds: z.array(z.string()).min(1),
	force: z.boolean().optional().default(false),
});

type BlockPreview = {
	blockId: string;
	skipped: boolean;
	survivors: Place[];
	rejects: (Place & { reason: string })[];
	costEstimate: number;
};

app.post("/preview", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = previewBodySchema.safeParse(await c.req.json());
	if (!parsed.success) return c.json({ error: "Invalid body", issues: parsed.error.issues }, 400);
	const { blockIds, force } = parsed.data;

	const { data: existingBlocks, error: blocksError } = await supabase
		.from("sales_blocks")
		.select("id, researched_at, filter_version")
		.in("id", blockIds);
	if (blocksError) return c.json({ error: "Failed to load block state" }, 500);

	const blockById = new Map((existingBlocks ?? []).map((b) => [b.id as string, b]));
	const circumradiusMeters = getHexagonEdgeLengthAvg(H3_RESOLUTION, "m");

	const blocks: BlockPreview[] = await Promise.all(
		blockIds.map(async (blockId): Promise<BlockPreview> => {
			const existingBlock = blockById.get(blockId);
			const staleness = isBlockStale({
				researched_at: existingBlock?.researched_at ?? null,
				filter_version: existingBlock?.filter_version ?? null,
			});

			if (!staleness.stale && !force) {
				return { blockId, skipped: true, survivors: [], rejects: [], costEstimate: 0 };
			}

			const [lat, lng] = cellToLatLng(blockId);
			const candidates = await fetchNearbyRestaurants(lat, lng, circumradiusMeters);

			const inHex = candidates.filter(
				(cand) => latLngToCell(cand.geometry.location.lat, cand.geometry.location.lng, H3_RESOLUTION) === blockId,
			);

			const placeIds = inHex.map((cand) => cand.place_id);
			const { data: existingLeads } = placeIds.length
				? await supabase.from("leads").select("place_id, pipeline_stage, researched_at").in("place_id", placeIds)
				: { data: [] as { place_id: string; pipeline_stage: string | null; researched_at: string | null }[] };
			const leadByPlaceId = new Map((existingLeads ?? []).map((l) => [l.place_id, l]));

			const survivors: Place[] = [];
			const rejects: (Place & { reason: string })[] = [];

			for (const candidate of inHex) {
				const existingLead = leadByPlaceId.get(candidate.place_id);
				const result = classifyCandidate({
					place: { place_id: candidate.place_id, name: candidate.name, types: candidate.types, business_status: candidate.business_status },
					existingLead: existingLead
						? { pipeline_stage: existingLead.pipeline_stage, researched_at: existingLead.researched_at }
						: null,
				});

				const asPlace: Place = {
					place_id: candidate.place_id,
					name: candidate.name,
					lat: candidate.geometry.location.lat,
					lng: candidate.geometry.location.lng,
					user_ratings_total: candidate.user_ratings_total ?? 0,
					block_id: blockId,
				};

				if (result.verdict === "reject") {
					rejects.push({ ...asPlace, category: result.category!, reason: result.reason! });
				} else {
					survivors.push(asPlace);
				}
			}

			survivors.sort((a, b) => (b.user_ratings_total ?? 0) - (a.user_ratings_total ?? 0));

			return {
				blockId,
				skipped: false,
				survivors,
				rejects,
				costEstimate: survivors.length * COST_PER_RESTAURANT_RESEARCH,
			};
		}),
	);

	const totalCostEstimate = blocks.reduce((sum, b) => sum + b.costEstimate, 0);

	return c.json({ blocks, totalCostEstimate });
});

// ---------------------------------------------------------------------------
// POST /commit — the only mutating batch call (ZOR-362). Writes sales_blocks,
// upserts leads, and enqueues research via pg-boss. See ADR-0006, ADR-0007.
// ---------------------------------------------------------------------------

const placeSchema = z.object({
	place_id: z.string(),
	name: z.string(),
	lat: z.number(),
	lng: z.number(),
	address: z.string().optional(),
	user_ratings_total: z.number().optional(),
	category: z.string().optional(),
});

const commitBodySchema = z.object({
	blocks: z.array(z.object({ blockId: z.string(), checked: z.array(placeSchema) })).min(1),
});

app.post("/commit", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = commitBodySchema.safeParse(await c.req.json());
	if (!parsed.success) return c.json({ error: "Invalid body", issues: parsed.error.issues }, 400);
	const { blocks } = parsed.data;
	const batchId = c.req.header("x-request-id") ?? randomUUID();

	const { error: blocksError } = await supabase.from("sales_blocks").upsert(
		blocks.map((b) => ({ id: b.blockId, status: "queued", batch_id: batchId, filter_version: REJECT_FILTER_VERSION })),
		{ onConflict: "id" },
	);
	if (blocksError) {
		console.error("[COMMIT] sales_blocks upsert failed:", blocksError);
		return c.json({ error: "Failed to update block state" }, 500);
	}

	const places: Place[] = blocks.flatMap((b) =>
		b.checked.map((place) => ({ ...place, block_id: b.blockId })),
	);

	if (places.length === 0) return c.json({ leadIds: [] });

	const { leadIds } = await enqueueEligibilityResearch(supabase, places, {
		batchId,
		assignedRep: auth.userId,
		userId: auth.userId,
		franchiseId: null,
	});

	return c.json({ leadIds });
});

// ---------------------------------------------------------------------------
// POST /research — single ad-hoc restaurant search (manual search / re-research)
// ---------------------------------------------------------------------------

app.post("/research", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = placeSchema.safeParse(await c.req.json());
	if (!parsed.success) return c.json({ error: "Invalid body", issues: parsed.error.issues }, 400);

	const batchId = c.req.header("x-request-id") ?? randomUUID();
	const { leadIds } = await enqueueEligibilityResearch(supabase, [parsed.data], {
		batchId,
		assignedRep: auth.userId,
		userId: auth.userId,
		franchiseId: null,
	});

	return c.json({ leadId: leadIds[0] }, 202);
});

export default app;
