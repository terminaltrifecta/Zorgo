import express from "express";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { resolveRecommendationIdentity } from "@zorgo/backend";

const router = express.Router();

const MAX_ITEM_COUNT = 5;
const MAX_COMPONENT_COUNT = 3;

const simultaneousRecommendationRequestSchema = z.object({
	userKey: z.string().trim().min(1).optional(),
	customerId: z.union([z.string().trim().min(1), z.coerce.number().int().positive()]).optional(),
	locationId: z.coerce.number().int().positive(),
	topK: z.coerce.number().int().min(1).max(MAX_ITEM_COUNT).optional(),
	componentTopK: z.coerce.number().int().min(1).max(MAX_COMPONENT_COUNT).optional(),
	currentModificationsByItem: z.record(z.string(), z.unknown()).optional(),
	seed: z.coerce.number().int().optional(),
});

const mlComponentRecommendationSchema = z.object({
	rank: z.number().int().positive().optional(),
	action: z.enum(["add", "remove"]),
	component_id: z.number().int().positive(),
	component_name: z.string().nullable().optional(),
	quantity: z.number().optional(),
	score: z.number(),
	delta: z.number(),
	current_score: z.number().optional(),
	base_item_score: z.number().optional(),
	item_id: z.number().int().positive().optional(),
	location_id: z.number().int().positive().optional(),
	rule_id: z.number().int().positive().nullable().optional(),
	option_id: z.number().int().positive().nullable().optional(),
	group_name: z.string().nullable().optional(),
	upcharge_price: z.number().nullable().optional(),
	source: z.string().optional(),
	model: z.string().optional(),
	checkpoint_version: z.string().optional(),
});

const mlItemRecommendationSchema = z.object({
	source: z.enum(["top", "discover", "common"]),
	rank: z.number().int().positive(),
	item_id: z.number().int().positive(),
	name: z.string().nullable().optional(),
	score: z.number().optional(),
	probability: z.number().optional(),
	order_count: z.number().optional(),
	component_recommendations: z.array(mlComponentRecommendationSchema).optional(),
});

const mlResponseSchema = z.object({
	status: z.string().optional(),
	foodspace_dim: z.coerce.number().int(),
	customer_id: z.union([z.string(), z.number()]).optional(),
	location_id: z.number().int().positive(),
	top_k: z.number().int().positive(),
	component_top_k: z.number().int().positive(),
	recommendations: z.object({
		top: z.array(mlItemRecommendationSchema),
		discover: z.array(mlItemRecommendationSchema),
		common: z.array(mlItemRecommendationSchema),
	}),
	items: z.array(mlItemRecommendationSchema),
	metadata: z.record(z.string(), z.unknown()).nullable().optional(),
	error: z.string().nullable().optional(),
});

function normalizePath(path: string) {
	return path.startsWith("/") ? path : `/${path}`;
}

function resolveSimultaneousRecommendationServiceUrl() {
	const baseUrl = process.env.PYTHON_ML_API_URL || "http://localhost:8000";
	const path =
		process.env.PYTHON_ML_SIMULTANEOUS_RECOMMENDATIONS_PATH ||
		"/simultaneous-suggestions-and-component-edits";
	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(path)}`;
}

async function assertLocationAccess(
	locationId: number,
	auth:
		| { franchiseIds?: number[]; locationIds?: number[] }
		| undefined,
) {
	if (!auth) {
		return { ok: false as const, status: 401, error: "Authentication context missing" };
	}

	const hasDirectLocationAccess = auth.locationIds?.includes(locationId) ?? false;
	let hasFranchiseAccess = false;

	if (!hasDirectLocationAccess && auth.franchiseIds?.length) {
		const { data: locationRow, error: locationError } = await supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", locationId)
			.maybeSingle();

		if (locationError) {
			throw new Error(
				`Failed to resolve franchise access for location ${locationId}: ${locationError.message}`,
			);
		}

		hasFranchiseAccess =
			typeof locationRow?.franchise_id === "number" &&
			auth.franchiseIds.includes(locationRow.franchise_id);
	}

	if (!hasDirectLocationAccess && !hasFranchiseAccess) {
		return {
			ok: false as const,
			status: 403,
			error: "Requested location is not accessible for this credential",
		};
	}

	return { ok: true as const };
}

async function enrichItems(rawItems: z.infer<typeof mlItemRecommendationSchema>[]) {
	const itemIds = Array.from(new Set(rawItems.map((row) => row.item_id)));
	const componentRows = rawItems.flatMap((row) => row.component_recommendations ?? []);
	const componentIds = Array.from(new Set(componentRows.map((row) => row.component_id)));
	const ruleIds = Array.from(
		new Set(
			componentRows
				.map((row) => row.rule_id)
				.filter((value): value is number => typeof value === "number"),
		),
	);

	const [itemsResult, componentsResult, rulesResult] = await Promise.all([
		itemIds.length > 0
			? supabase
					.from("items")
					.select("item_id, name, price, base_item_id")
					.in("item_id", itemIds)
			: Promise.resolve({ data: [], error: null }),
		componentIds.length > 0
			? supabase
					.from("components")
					.select("id, name, serving_weight, component_type_id")
					.in("id", componentIds)
			: Promise.resolve({ data: [], error: null }),
		ruleIds.length > 0
			? supabase
					.from("item_rules")
					.select("rule_id, group_name, min_selection, max_selection, included_quantity")
					.in("rule_id", ruleIds)
			: Promise.resolve({ data: [], error: null }),
	]);

	if (itemsResult.error || !itemsResult.data) {
		throw new Error(
			`Failed to enrich simultaneous recommendations: ${itemsResult.error?.message ?? "items query failed"}`,
		);
	}
	if (componentsResult.error || !componentsResult.data) {
		throw new Error(
			`Failed to enrich simultaneous recommendations: ${componentsResult.error?.message ?? "components query failed"}`,
		);
	}
	if (rulesResult.error || !rulesResult.data) {
		throw new Error(
			`Failed to enrich simultaneous recommendations: ${rulesResult.error?.message ?? "item_rules query failed"}`,
		);
	}

	const itemMap = new Map<number, any>(
		itemsResult.data.map((row: any) => [row.item_id, row] as const),
	);
	const componentMap = new Map<number, any>(
		componentsResult.data.map((row: any) => [row.id, row] as const),
	);
	const ruleMap = new Map<number, any>(
		rulesResult.data.map((row: any) => [row.rule_id, row] as const),
	);

	return rawItems.map((item) => {
		const itemRow = itemMap.get(item.item_id);
		return {
			source: item.source,
			rank: item.rank,
			itemId: item.item_id,
			name: itemRow?.name ?? item.name ?? "",
			price: itemRow?.price ?? null,
			baseItemId: itemRow?.base_item_id ?? item.item_id,
			score: item.score,
			probability: item.probability,
			orderCount: item.order_count,
			componentRecommendations: (item.component_recommendations ?? []).map((rec) => {
				const component = componentMap.get(rec.component_id);
				const rule = typeof rec.rule_id === "number" ? ruleMap.get(rec.rule_id) : null;

				return {
					rank: rec.rank,
					action: rec.action,
					quantity: rec.quantity ?? 1,
					score: rec.score,
					delta: rec.delta,
					currentScore: rec.current_score,
					baseItemScore: rec.base_item_score,
					ruleId: rec.rule_id ?? null,
					optionId: rec.option_id ?? null,
					groupName: rec.group_name ?? rule?.group_name ?? null,
					upchargePrice: rec.upcharge_price ?? null,
					component: {
						id: rec.component_id,
						name: component?.name ?? rec.component_name ?? "",
						servingWeight: component?.serving_weight ?? null,
						componentTypeId: component?.component_type_id ?? null,
					},
					rule: rule
						? {
								ruleId: rule.rule_id,
								groupName: rule.group_name,
								minSelection: rule.min_selection,
								maxSelection: rule.max_selection,
								includedQuantity: rule.included_quantity,
							}
						: null,
				};
			}),
		};
	});
}

function bucketItems(items: Awaited<ReturnType<typeof enrichItems>>) {
	const compact = items.map((item) => ({
		source: item.source,
		rank: item.rank,
		itemId: item.itemId,
		name: item.name,
		price: item.price,
		baseItemId: item.baseItemId,
		score: item.score,
		probability: item.probability,
		orderCount: item.orderCount,
	}));
	return {
		top: compact.filter((item) => item.source === "top"),
		discover: compact.filter((item) => item.source === "discover"),
		common: compact.filter((item) => item.source === "common"),
	};
}

router.get("/health", (_req, res) => {
	res.json({
		status: "healthy",
		service: "simultaneous_recommendations",
		timestamp: new Date().toISOString(),
	});
});

router.post("/", async (req, res) => {
	try {
		const parsedRequest = simultaneousRecommendationRequestSchema.safeParse(req.body);
		if (!parsedRequest.success) {
			res.status(400).json({
				error: "Invalid simultaneous recommendation request",
				details: parsedRequest.error.flatten(),
			});
			return;
		}

		const request = parsedRequest.data;
		if (!request.userKey && request.customerId === undefined) {
			res.status(400).json({ error: "Either userKey or customerId is required" });
			return;
		}

		const access = await assertLocationAccess(
			request.locationId,
			(req as any).auth as
				| { franchiseIds?: number[]; locationIds?: number[] }
				| undefined,
		);
		if (!access.ok) {
			res.status(access.status).json({ error: access.error });
			return;
		}

		const requestedUserKey =
			request.userKey ?? `customer:${String(request.customerId).trim()}`;
		const resolvedIdentity = await resolveRecommendationIdentity(supabase, {
			userKey: requestedUserKey,
			locationId: request.locationId,
		});

		const upstreamBody = {
			customer_id: resolvedIdentity.effectiveUserKey,
			location_id: request.locationId,
			top_k: request.topK ?? MAX_ITEM_COUNT,
			component_top_k: request.componentTopK ?? MAX_COMPONENT_COUNT,
			current_modifications_by_item: request.currentModificationsByItem ?? {},
			seed: request.seed,
		};

		const upstreamStartedAt = Date.now();
		const response = await fetch(resolveSimultaneousRecommendationServiceUrl(), {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(upstreamBody),
		});
		const rawPayload = await response.json().catch(() => null);
		const upstreamMs = Date.now() - upstreamStartedAt;

		if (!response.ok) {
			const parsedError = z
				.object({
					error: z.string().optional(),
					detail: z.string().optional(),
				})
				.safeParse(rawPayload);
			const message = parsedError.success
				? (parsedError.data.error ?? parsedError.data.detail)
				: `Simultaneous recommendation service returned ${response.status}`;
			throw new Error(
				message ?? `Simultaneous recommendation service returned ${response.status}`,
			);
		}

		const parsed = mlResponseSchema.safeParse(rawPayload);
		if (!parsed.success) {
			throw new Error("Simultaneous recommendation service returned an invalid payload");
		}
		if (parsed.data.status === "error" || parsed.data.error) {
			throw new Error(parsed.data.error ?? "Simultaneous recommendation service failed");
		}

		const enrichmentStartedAt = Date.now();
		const items = await enrichItems(parsed.data.items);
		const enrichmentMs = Date.now() - enrichmentStartedAt;
		const metadata: Record<string, unknown> = {
			...(parsed.data.metadata ?? {}),
			requestedUserKey: resolvedIdentity.requestedUserKey,
			effectiveUserKey: resolvedIdentity.effectiveUserKey,
			resolvedUserKey: resolvedIdentity.resolvedUserKey ?? null,
			resolutionSource: resolvedIdentity.resolutionSource,
			nodeTimingsMs: {
				upstream: upstreamMs,
				enrichment: enrichmentMs,
			},
		};
		const payload = {
			ok: true,
			foodspaceDim: parsed.data.foodspace_dim,
			locationId: parsed.data.location_id,
			topK: parsed.data.top_k,
			componentTopK: parsed.data.component_top_k,
			recommendations: bucketItems(items),
			items,
			metadata,
		};

		const estimatedResponseBytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
		metadata.estimatedResponseBytes = estimatedResponseBytes;
		res.json(payload);
	} catch (error: any) {
		console.error("[SIMULTANEOUS_RECOMMENDATIONS] Error:", error);
		res.status(502).json({
			error: error?.message ?? "Failed to fetch simultaneous recommendations",
		});
	}
});

export default router;
