import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { cellToLatLng, getHexagonEdgeLengthAvg, latLngToCell } from "h3-js";
import {
	COST_PER_RESTAURANT_RESEARCH,
	H3_RESOLUTION,
	isBlockStale,
	REJECT_FILTER_VERSION,
	authorize,
	type Place,
	type Lead,
	type SalesBlock,
} from "@zorgo/universal";
import { leadPatchSchema } from "@zorgo/universal/schemas/salesSchemas";
import { classifyCandidate } from "@zorgo/backend/sales/filterCriteria";
import { fetchNearbyRestaurants } from "@zorgo/backend/maps/googlePlaces";
import { supabase } from "../../lib/clients";
import { paginate } from "../../lib/pagination";
import { fetchAllLocationBlocks } from "../../lib/locations";
import { enqueueEligibilityResearch } from "../sales/producer";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

// Prospecting is Zorgo's own funnel, not a tenant's — leads, blocks and the
// Places spend behind /research and /preview. Every handler below checked only
// that a caller was signed in, so any franchise token reached all of it. Sits on
// the path so a new sales route inherits it.
//
// This is the tenant check, not a capability one: `owner` resolves to `"*"`, so
// a franchise owner holds `portal.page.sales` and a capability check cannot tell
// them apart from Zorgo staff. Only portalRole can.
app.use("*", async (c, next) => {
	if (!authorize(c.get("auth"), { portal: true }))
		return c.json({ error: "Forbidden" }, 403);
	return next();
});

async function resolveLocationBlocks(idSet: Set<string>) {
	const all = await fetchAllLocationBlocks();
	return all.filter((loc) => idSet.has(loc.block_id));
}

// ---------------------------------------------------------------------------
// GET /leads — paginated lead list
// ---------------------------------------------------------------------------

const paginationSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

const blockLeadsQuerySchema = z.object({
	block: z.string().min(1).transform((s) => s.split(",")),
});

app.get("/leads", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	// Block-scoped browse: unpaginated leads in the selected blocks, plus the
	// converted franchises' locations resolving into those blocks as read-only rows.
	const blockParsed = blockLeadsQuerySchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
	if (blockParsed.success) {
		const ids = blockParsed.data.block;

		const [leadsRes, locations] = await Promise.all([
			supabase.from("leads").select("*").in("block_id", ids).order("created_at", { ascending: false }),
			resolveLocationBlocks(new Set(ids)),
		]);
		if (leadsRes.error) return c.json({ error: leadsRes.error.message }, 500);

		const rows: Lead[] = (leadsRes.data ?? []) as Lead[];
		for (const loc of locations) {
			const franchiseName = (loc.franchises as { name?: string } | null)?.name;
			rows.push({
				id: `loc-${loc.location_id}`,
				place_id: "",
				name: franchiseName ?? (loc.name as string) ?? "Active customer",
				address: (loc.address as string) ?? "",
				pipeline_stage: "won",
				assigned_rep: null,
				run_status: null,
				score: null,
				metadata: null,
				researched_at: null,
				created_at: "",
				lat: loc.lat as number,
				lng: loc.lng as number,
				block_id: loc.block_id,
				batch_id: "",
				franchise_id: loc.franchise_id as number,
				read_only: true,
			});
		}
		return c.json({ rows });
	}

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

	const parsed = leadPatchSchema.safeParse(body);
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

app.patch("/leads", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const body = await c.req.json().catch(() => ({}));
	const parsed = z.object({ ids: z.array(z.string().uuid()).min(1), patch: leadPatchSchema }).safeParse(body);
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { data, error } = await supabase
		.from("leads")
		.update(parsed.data.patch)
		.in("id", parsed.data.ids)
		.select("*");

	if (error) return c.json({ error: error.message }, 500);
	return c.json({ rows: data });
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

	const [blocksRes, leadsRes, locations] = await Promise.all([
		supabase.from("sales_blocks").select("*").in("id", ids),
		supabase.from("leads").select("block_id, pipeline_stage").in("block_id", ids),
		resolveLocationBlocks(new Set(ids)),
	]);
	if (blocksRes.error) return c.json({ error: blocksRes.error.message }, 500);
	if (leadsRes.error) return c.json({ error: leadsRes.error.message }, 500);

	const opportunityCounts = new Map<string, number>();
	const acquisitionCounts = new Map<string, number>();
	const bump = (map: Map<string, number>, id: string) => map.set(id, (map.get(id) ?? 0) + 1);

	for (const lead of leadsRes.data ?? []) {
		if (!lead.block_id) continue;
		if (lead.pipeline_stage === "won") bump(acquisitionCounts, lead.block_id);
		else if (UNCONVERTED_STAGES.has(lead.pipeline_stage ?? "")) bump(opportunityCounts, lead.block_id);
	}

	for (const location of locations) bump(acquisitionCounts, location.block_id);

	// Always return a row for every requested id, even unscanned/empty ones —
	// the client caches on "did we ever fetch this id", so a silently omitted
	// id would look "not yet fetched" forever and get refetched every pan.
	const blockById = new Map((blocksRes.data ?? []).map((row) => [row.id as string, row as SalesBlock]));

	const rows: SalesBlock[] = ids.map((id) => {
		const existing = blockById.get(id);
		return {
			id,
			status: existing?.status ?? null,
			researched_at: existing?.researched_at ?? null,
			filter_version: existing?.filter_version ?? null,
			batch_id: existing?.batch_id ?? "",
			opportunity_count: opportunityCounts.get(id) ?? 0,
			acquisition_count: acquisitionCounts.get(id) ?? 0,
		};
	});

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
