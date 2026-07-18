import { Router } from "express";
import { z } from "zod";
import { cellToLatLng, getHexagonEdgeLengthAvg, latLngToCell } from "h3-js";
import {
	COST_PER_RESTAURANT_RESEARCH,
	H3_RESOLUTION,
	isBlockStale,
} from "@zorgo";
import { supabase } from "../../lib/clients";
import {
	classifyCandidate,
	type ExistingLeadInfo,
	type NearbySearchCandidate,
} from "../skills/blockResearch/filterCriteria";

/**
 * Non-mutating preview endpoint (ZOR-360, ADR-0006): scans the requested blocks via
 * Google Places Nearby Search, exact-filters to true hex membership, and runs the
 * reject filter — but writes nothing (no `leads`/`sales_blocks` rows, no `batch_id`,
 * no BullMQ jobs). The commit endpoint (ZOR-362) is the only mutating call.
 */
const router = Router();

const previewBodySchema = z.object({
	blockIds: z.array(z.string()).min(1),
	// Re-scan a block even if it isn't stale — set when the rep explicitly re-selects
	// an already-fresh block rather than relying on the default skip-fresh behavior.
	force: z.boolean().optional().default(false),
});

const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY!;
const NEARBY_SEARCH_URL =
	"https://maps.googleapis.com/maps/api/place/nearbysearch/json";

interface NearbySearchResult {
	place_id: string;
	name: string;
	geometry: { location: { lat: number; lng: number } };
	types?: string[];
	business_status?: NearbySearchCandidate["business_status"];
	user_ratings_total?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Google requires a short delay before a `next_page_token` becomes valid, and hard-caps
 * pagination at 3 pages (60 results) regardless of how many more exist. We don't cap
 * survivors ourselves (ADR-0006), but Google's own ceiling still applies here.
 */
async function fetchNearbyRestaurants(
	lat: number,
	lng: number,
	radiusMeters: number,
): Promise<NearbySearchResult[]> {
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
			throw new Error(
				`Nearby Search failed (${data.status})${data.error_message ? `: ${data.error_message}` : ""}`,
			);
		}

		results.push(...(data.results ?? []));
		if (!data.next_page_token) break;
		pageToken = data.next_page_token;
		await sleep(2000);
	}

	return results;
}

type PreviewSurvivor = {
	place_id: string;
	name: string;
	user_ratings_total: number;
};
type PreviewReject = {
	place_id: string;
	name: string;
	category: string;
	reason: string;
};
type BlockPreview = {
	blockId: string;
	skipped: boolean;
	survivors: PreviewSurvivor[];
	rejects: PreviewReject[];
	costEstimate: number;
};

router.post("/", async (req, res) => {
	const parsed = previewBodySchema.safeParse(req.body);
	if (!parsed.success) {
		res
			.status(400)
			.json({ error: "Invalid body", issues: parsed.error.issues });
		return;
	}
	const { blockIds, force } = parsed.data;

	const { data: existingBlocks, error: blocksError } = await supabase
		.from("sales_blocks")
		.select("id, researched_at, filter_version")
		.in("id", blockIds);

	if (blocksError) {
		console.error("[PREVIEW] sales_blocks fetch failed:", blocksError);
		res.status(500).json({ error: "Failed to load block state" });
		return;
	}

	const blockById = new Map(
		(existingBlocks ?? []).map((b) => [b.id as string, b]),
	);
	// Fixed per H3 resolution, not per-cell — computed once for the whole request.
	const circumradiusMeters = getHexagonEdgeLengthAvg(H3_RESOLUTION, "m");

	const blocks: BlockPreview[] = await Promise.all(
		blockIds.map(async (blockId): Promise<BlockPreview> => {
			const existingBlock = blockById.get(blockId);
			// No sales_blocks row yet means never researched — isBlockStale treats
			// null researched_at/filter_version as stale both ways.
			const staleness = isBlockStale({
				researched_at: existingBlock?.researched_at ?? null,
				filter_version: existingBlock?.filter_version ?? null,
			});

			if (!staleness.stale && !force) {
				console.log(`[PREVIEW] block ${blockId}: skipped (fresh)`);
				return {
					blockId,
					skipped: true,
					survivors: [],
					rejects: [],
					costEstimate: 0,
				};
			}

			const [lat, lng] = cellToLatLng(blockId);
			const candidates = await fetchNearbyRestaurants(
				lat,
				lng,
				circumradiusMeters,
			);

			// Exact hex-membership — Nearby Search's circular radius over-fetches
			// slightly past the hex's edges/corners.
			const inHex = candidates.filter(
				(c) =>
					latLngToCell(
						c.geometry.location.lat,
						c.geometry.location.lng,
						H3_RESOLUTION,
					) === blockId,
			);

			const placeIds = inHex.map((c) => c.place_id);
			const { data: existingLeads } = placeIds.length
				? await supabase
						.from("leads")
						.select("place_id, pipeline_stage, researched_at")
						.in("place_id", placeIds)
				: { data: [] as never[] };
			const leadByPlaceId = new Map(
				(existingLeads ?? []).map((l: any) => [
					l.place_id as string,
					l as ExistingLeadInfo,
				]),
			);

			const survivors: PreviewSurvivor[] = [];
			const rejects: PreviewReject[] = [];

			for (const candidate of inHex) {
				// Nearby Search doesn't return `website` (that's a Details-only field) —
				// classifyCandidate treats a missing website as "skip the template-site
				// check", which is correct here: a per-Details-call preview would no
				// longer be near-instant.
				const place: NearbySearchCandidate = {
					place_id: candidate.place_id,
					name: candidate.name,
					types: candidate.types,
					business_status: candidate.business_status,
				};
				const result = classifyCandidate({
					place,
					existingLead: leadByPlaceId.get(candidate.place_id) ?? null,
				});

				if (result.verdict === "reject") {
					rejects.push({
						place_id: candidate.place_id,
						name: candidate.name,
						category: result.category!,
						reason: result.reason!,
					});
				} else {
					survivors.push({
						place_id: candidate.place_id,
						name: candidate.name,
						user_ratings_total: candidate.user_ratings_total ?? 0,
					});
				}
			}

			survivors.sort((a, b) => b.user_ratings_total - a.user_ratings_total);

			console.log(
				`[PREVIEW] block ${blockId}: found=${inHex.length} rejected=${rejects.length} survivors=${survivors.length}`,
			);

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

	res.json({ blocks, totalCostEstimate });
});

export default router;
