import express from "express";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { resolveRecommendationIdentity } from "@zorgo/backend";

const router = express.Router();

const MAX_TOP_K = 5;

const componentModificationSchema = z
	.object({
		component_id: z.coerce.number().int().positive().optional(),
		componentId: z.coerce.number().int().positive().optional(),
		id: z.coerce.number().int().positive().optional(),
		action: z.string().trim().optional(),
		quantity: z.coerce.number().optional(),
		rule_id: z.coerce.number().int().positive().optional(),
		ruleId: z.coerce.number().int().positive().optional(),
		upcharge_price: z.coerce.number().optional(),
		upchargePrice: z.coerce.number().optional(),
	})
	.passthrough();

const currentModificationsSchema = z
	.object({
		additions: z.array(componentModificationSchema).optional(),
		added_components: z.array(componentModificationSchema).optional(),
		addedComponentIds: z.array(z.coerce.number().int().positive()).optional(),
		removals: z.array(componentModificationSchema).optional(),
		removed_components: z.array(componentModificationSchema).optional(),
		removedComponentIds: z.array(z.coerce.number().int().positive()).optional(),
		components: z.array(componentModificationSchema).optional(),
		selections: z.array(componentModificationSchema).optional(),
	})
	.passthrough()
	.default({});

const componentRecommendationRequestSchema = z.object({
	userKey: z.string().trim().min(1).optional(),
	customerId: z.union([z.string().trim().min(1), z.coerce.number().int().positive()]).optional(),
	locationId: z.coerce.number().int().positive(),
	itemId: z.coerce.number().int().positive(),
	currentModifications: currentModificationsSchema.optional(),
	topK: z.coerce.number().int().min(1).max(MAX_TOP_K).optional(),
	model: z.enum(["32d", "128d"]).optional(),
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
});

const mlMetadataSchema = z
	.record(z.string(), z.unknown())
	.nullable()
	.optional();

const mlComponentResponseSchema = z.object({
	status: z.string().optional(),
	model: z.string().optional(),
	customer_id: z.union([z.string(), z.number()]).optional(),
	location_id: z.number().int().positive().optional(),
	item_id: z.number().int().positive().optional(),
	top_k: z.number().int().positive().optional(),
	recommendations: z.array(mlComponentRecommendationSchema),
	metadata: mlMetadataSchema,
	error: z.string().nullable().optional(),
});

function normalizePath(path: string) {
	return path.startsWith("/") ? path : `/${path}`;
}

function resolveComponentRecommendationServiceUrl(model: "32d" | "128d") {
	const baseUrl = process.env.PYTHON_ML_API_URL || "http://localhost:8000";
	const explicitPath = process.env.PYTHON_ML_COMPONENT_RECOMMENDATIONS_PATH;
	const defaultPath =
		model === "128d"
			? "/component-recommendations/128"
			: "/component-recommendations/32";

	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(explicitPath || defaultPath)}`;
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

async function enrichComponentRecommendations(
	recommendations: z.infer<typeof mlComponentRecommendationSchema>[],
) {
	if (recommendations.length === 0) return [];

	const componentIds = Array.from(
		new Set(recommendations.map((row) => row.component_id)),
	);
	const ruleIds = Array.from(
		new Set(
			recommendations
				.map((row) => row.rule_id)
				.filter((value): value is number => typeof value === "number"),
		),
	);

	const [componentsResult, rulesResult] = await Promise.all([
		supabase
			.from("components")
			.select("id, name, serving_weight, component_type_id, price_per_serving")
			.in("id", componentIds),
		ruleIds.length > 0
			? supabase
					.from("item_rules")
					.select("rule_id, group_name, min_selection, max_selection, included_quantity")
					.in("rule_id", ruleIds)
			: Promise.resolve({ data: [], error: null }),
	]);

	if (componentsResult.error || !componentsResult.data) {
		throw new Error(
			`Failed to enrich component recommendations: ${componentsResult.error?.message ?? "components query failed"}`,
		);
	}

	if (rulesResult.error || !rulesResult.data) {
		throw new Error(
			`Failed to enrich component recommendations: ${rulesResult.error?.message ?? "item_rules query failed"}`,
		);
	}

	const componentMap = new Map<number, any>(
		componentsResult.data.map((row: any) => [row.id, row] as const),
	);
	const ruleMap = new Map<number, any>(
		rulesResult.data.map((row: any) => [row.rule_id, row] as const),
	);

	return recommendations.map((rec) => {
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
			itemId: rec.item_id,
			locationId: rec.location_id,
			ruleId: rec.rule_id ?? null,
			optionId: rec.option_id ?? null,
			groupName: rec.group_name ?? rule?.group_name ?? null,
			upchargePrice: rec.upcharge_price ?? null,
			source: rec.source,
			component: {
				id: rec.component_id,
				name: component?.name ?? rec.component_name ?? "",
				serving_weight: component?.serving_weight ?? null,
				component_type_id: component?.component_type_id ?? null,
				price_per_serving: component?.price_per_serving ?? null,
			},
			rule: rule
				? {
						rule_id: rule.rule_id,
						group_name: rule.group_name,
						min_selection: rule.min_selection,
						max_selection: rule.max_selection,
						included_quantity: rule.included_quantity,
					}
				: null,
		};
	});
}

router.get("/health", (_req, res) => {
	res.json({
		status: "healthy",
		service: "component_recommendations",
		timestamp: new Date().toISOString(),
	});
});

router.post("/", async (req, res) => {
	try {
		const parsedRequest = componentRecommendationRequestSchema.safeParse(req.body);

		if (!parsedRequest.success) {
			res.status(400).json({
				error: "Invalid component recommendation request",
				details: parsedRequest.error.flatten(),
			});
			return;
		}

		const request = parsedRequest.data;
		if (!request.userKey && request.customerId === undefined) {
			res.status(400).json({
				error: "Either userKey or customerId is required",
			});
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

		const model = request.model ?? "32d";
		const topK = Math.min(MAX_TOP_K, Math.max(1, Math.trunc(request.topK ?? MAX_TOP_K)));
		const url = resolveComponentRecommendationServiceUrl(model);

		const upstreamBody = {
			customer_id: resolvedIdentity.effectiveUserKey,
			location_id: request.locationId,
			item: request.itemId,
			current_modifications: request.currentModifications ?? {},
			top_k: topK,
			model,
		};

		const response = await fetch(url, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(upstreamBody),
		});

		const rawPayload = await response.json().catch(() => null);

		if (!response.ok) {
			const parsedError = z
				.object({
					error: z.string().optional(),
					detail: z.string().optional(),
				})
				.safeParse(rawPayload);
			const message = parsedError.success
				? (parsedError.data.error ?? parsedError.data.detail)
				: `Component recommendation service returned ${response.status}`;

			throw new Error(
				message ?? `Component recommendation service returned ${response.status}`,
			);
		}

		const parsed = mlComponentResponseSchema.safeParse(rawPayload);
		if (!parsed.success) {
			throw new Error("Component recommendation service returned an invalid payload");
		}

		if (parsed.data.status === "error" || parsed.data.error) {
			throw new Error(parsed.data.error ?? "Component recommendation service failed");
		}

		const recommendations = await enrichComponentRecommendations(
			parsed.data.recommendations,
		);

		res.json({
			ok: true,
			model: parsed.data.model ?? model,
			locationId: parsed.data.location_id ?? request.locationId,
			itemId: parsed.data.item_id ?? request.itemId,
			topK,
			recommendations,
			metadata: {
				...(parsed.data.metadata ?? {}),
				requestedUserKey: resolvedIdentity.requestedUserKey,
				effectiveUserKey: resolvedIdentity.effectiveUserKey,
				resolvedUserKey: resolvedIdentity.resolvedUserKey ?? null,
				resolutionSource: resolvedIdentity.resolutionSource,
			},
		});
	} catch (error: any) {
		console.error("[COMPONENT_RECOMMENDATIONS] Error:", error);
		res.status(502).json({
			error: error?.message ?? "Failed to fetch component recommendations",
		});
	}
});

export default router;
