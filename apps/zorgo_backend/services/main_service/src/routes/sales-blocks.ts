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
} from "@zorgo/universal";
import {
	classifyCandidate,
	type ExistingLeadInfo,
	type NearbySearchCandidate,
} from "@zorgo/universal/utils/filterCriteria";
import { supabase } from "../../lib/clients";
import type { AppEnv } from "../middleware/auth";
import type { SalesBlock } from "@zorgo/universal/utils/salesUtils";

const app = new Hono<AppEnv>();
const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL!;

// sales_blocks has no RLS policies (service-role only, see the ZOR-354 migration) —
// this route is the only way a browser client can read block state for the map.
const querySchema = z.object({
	// H3 cell IDs currently visible on the map, comma-separated.
	ids: z.string().min(1).transform((s) => s.split(",")),
});

app.get("/", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = querySchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
	if (!parsed.success) return c.json({ error: "Invalid query" }, 400);

	const { data, error } = await supabase
		.from("sales_blocks")
		.select("*")
		.in("id", parsed.data.ids);
	if (error) return c.json({ error: error.message }, 500);

	return c.json({ rows: (data ?? []) as SalesBlock[] });
});

// ---------------------------------------------------------------------------
// POST /preview — block scan + reject filter, non-mutating (ZOR-360)
// ---------------------------------------------------------------------------

const previewBodySchema = z.object({
	blockIds: z.array(z.string()).min(1),
	force: z.boolean().optional().default(false),
});

const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY!;
const NEARBY_SEARCH_URL = "https://maps.googleapis.com/maps/api/place/nearbysearch/json";

interface NearbySearchResult {
	place_id: string;
	name: string;
	geometry: { location: { lat: number; lng: number } };
	types?: string[];
	business_status?: NearbySearchCandidate["business_status"];
	user_ratings_total?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchNearbyRestaurants(lat: number, lng: number, radiusMeters: number): Promise<NearbySearchResult[]> {
	const results: NearbySearchResult[] = [];
	let pageToken: string | undefined;

	for (let page = 0; page < 3; page++) {
		const params = new URLSearchParams({
			location: `${lat},${lng}`,
			radius: String(Math.round(radiusMeters)),
			type: "restaurant",
			key: GOOGLE_PLACES_API_KEY,
			...(pageToken ? { pagetoken: pageToken } : {}),
		});
		const res = await fetch(`${NEARBY_SEARCH_URL}?${params}`);
		const data = await res.json();

		if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
			throw new Error(`Nearby Search failed (${data.status})${data.error_message ? `: ${data.error_message}` : ""}`);
		}

		results.push(...(data.results ?? []));
		if (!data.next_page_token) break;
		pageToken = data.next_page_token;
		await sleep(2000);
	}

	return results;
}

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
				: { data: [] as never[] };
			const leadByPlaceId = new Map((existingLeads ?? []).map((l: any) => [l.place_id as string, l as ExistingLeadInfo]));

			const survivors: Place[] = [];
			const rejects: (Place & { reason: string })[] = [];

			for (const candidate of inHex) {
				const place: NearbySearchCandidate = {
					place_id: candidate.place_id,
					name: candidate.name,
					types: candidate.types,
					business_status: candidate.business_status,
				};
				const result = classifyCandidate({ place, existingLead: leadByPlaceId.get(candidate.place_id) ?? null });

				const asPlace: Place = {
					place_id: candidate.place_id,
					name: candidate.name,
					lat: candidate.geometry.location.lat,
					lng: candidate.geometry.location.lng,
					user_ratings_total: candidate.user_ratings_total ?? 0,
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
// POST /commit — the only mutating call (ZOR-362). Writes sales_blocks, then
// hands the checked places to agent_service to upsert as leads and queue for
// research. See ADR-0006, ADR-0007.
// ---------------------------------------------------------------------------

const commitBodySchema = z.object({
	blocks: z.array(z.object({ blockId: z.string(), checked: z.array(z.object({
		place_id: z.string(),
		name: z.string(),
		lat: z.number(),
		lng: z.number(),
		address: z.string().optional(),
		user_ratings_total: z.number().optional(),
		category: z.string().optional(),
	})) })).min(1),
});

const SKILL_ID = "eligibility-research";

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

	const targets = blocks.flatMap((b) => b.checked.map((place) => ({
		place_id: place.place_id,
		name: place.name,
		address: place.address ?? "",
		lat: place.lat,
		lng: place.lng,
		block_id: b.blockId,
	})));

	if (targets.length === 0) return c.json({ leadIds: [] });

	// agent_service is private-network-only and trusts whatever userId it's handed
	// (see authContext.ts) — the same x-zorgo-auth-context shape the gateway sends
	// for browser calls, self-constructed here since this call originates from
	// main_service directly. See ADR-0007.
	const authContext = Buffer.from(JSON.stringify({ userId: auth.userId })).toString("base64");
	const invokeRes = await fetch(`${AGENT_SERVICE_URL}/invoke/${SKILL_ID}`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"x-zorgo-auth-context": authContext,
			"x-request-id": batchId,
		},
		body: JSON.stringify({ targets }),
	});
	if (!invokeRes.ok) {
		console.error("[COMMIT] agent_service invoke failed:", await invokeRes.text());
		return c.json({ error: "Failed to queue research" }, 500);
	}

	const { leadIds } = (await invokeRes.json()) as { leadIds: string[] };
	return c.json({ leadIds });
});

export default app;
