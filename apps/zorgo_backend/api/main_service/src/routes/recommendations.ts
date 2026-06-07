import express from "express";
import { supabase } from "../../lib/clients";
import {
	CustomizeCartRequestSchema,
	MAX_COMPONENT_RECOMMENDATION_COUNT,
	RecommendationRequestSchema,
	bucketSimultaneousItems,
	enrichComponentRecommendations,
	enrichSimultaneousItems,
	fetchComponentRecommendations,
	fetchSimultaneousRecommendations,
	resolveRecommendationIdentity,
	type ComponentRecommendationModel,
	type CurrentModifications,
	type RecommendationCartItem,
} from "@zorgo/backend";

const router = express.Router();

type AuthContext = { franchiseIds?: number[]; locationIds?: number[] } | undefined;

async function assertLocationAccess(locationId: number, auth: AuthContext) {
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

function customerUserKey(customerId: number) {
	return `customer:${customerId}`;
}

type MlCurrentModification = {
	component_id: number;
	action?: "add" | "remove";
	quantity?: number;
	rule_id?: number;
	upcharge_price?: number | null;
};

function toMlModificationFromOrderComponent(
	component: NonNullable<CurrentModifications["components"]>[number],
	action?: "add" | "remove",
): MlCurrentModification {
	return {
		component_id: component.id,
		action,
		quantity: component.quantity_servings,
		rule_id: component.rule_id ?? undefined,
		upcharge_price: component.upcharge ?? component.price_per_serving ?? undefined,
	};
}

function toMlModificationsFromRuleSelections(
	selections: NonNullable<CurrentModifications["selections"]>,
): MlCurrentModification[] {
	return selections.flatMap((ruleSelection) =>
		ruleSelection.selections
			.filter((selection) => selection.type === "component")
			.map((selection) => ({
				component_id: selection.id,
				action: "add" as const,
				quantity: selection.quantity,
				rule_id: ruleSelection.rule_id,
				upcharge_price: selection.upcharge,
			})),
	);
}

function toMlCurrentModifications(currentModifications?: CurrentModifications) {
	if (!currentModifications) return {};
	return {
		components: currentModifications.components?.map((component) =>
			toMlModificationFromOrderComponent(component, "add"),
		),
		selections: currentModifications.selections
			? toMlModificationsFromRuleSelections(currentModifications.selections)
			: undefined,
		removals: currentModifications.removals?.map((component) =>
			toMlModificationFromOrderComponent(component, "remove"),
		),
	};
}

function toMlCurrentModificationsFromCartItem(item: RecommendationCartItem) {
	return toMlCurrentModifications({
		components: item.components ?? undefined,
		selections: item.selections ?? undefined,
		removals: item.removedComponents,
	});
}

function toMlCurrentModificationsByItem(
	currentModificationsByItem?: Record<string, CurrentModifications>,
) {
	if (!currentModificationsByItem) return {};
	return Object.fromEntries(
		Object.entries(currentModificationsByItem).map(([itemId, currentModifications]) => [
			itemId,
			toMlCurrentModifications(currentModifications),
		]),
	);
}

function defaultComponentModel(): ComponentRecommendationModel {
	return process.env.FOODSPACE_DIM === "128" ? "128d" : "32d";
}

router.get("/health", (_req, res) => {
	res.json({
		status: "healthy",
		service: "recommendations",
		timestamp: new Date().toISOString(),
	});
});

router.post("/customizeCart", async (req, res) => {
	try {
		const parsedRequest = CustomizeCartRequestSchema.safeParse(req.body);
		if (!parsedRequest.success) {
			res.status(400).json({
				error: "Invalid cart customization recommendation request",
				details: parsedRequest.error.flatten(),
			});
			return;
		}

		const request = parsedRequest.data;
		const order = request.order;
		const customerId = order.customer.customer_id;

		const access = await assertLocationAccess(
			order.location_id,
			(req as any).auth as AuthContext,
		);
		if (!access.ok) {
			res.status(access.status).json({ error: access.error });
			return;
		}

		const resolvedIdentity = await resolveRecommendationIdentity(supabase, {
			userKey: customerUserKey(customerId),
			locationId: order.location_id,
		});
		const model = request.model ?? defaultComponentModel();
		const componentTopK = Math.min(
			MAX_COMPONENT_RECOMMENDATION_COUNT,
			Math.max(1, Math.trunc(request.componentTopK ?? MAX_COMPONENT_RECOMMENDATION_COUNT)),
		);

		const upstreamResults = await Promise.all(
			order.items.map(async (item) => {
				const response = await fetchComponentRecommendations({
					customerId: resolvedIdentity.effectiveUserKey,
					locationId: order.location_id,
					itemId: item.item_id,
					currentModifications: toMlCurrentModificationsFromCartItem(item),
					topK: componentTopK,
					model,
				});
				return {
					itemId: item.item_id,
					metadata: response.metadata ?? null,
					recommendations: response.recommendations.map((rec) => ({
						...rec,
						item_id: rec.item_id ?? item.item_id,
						location_id: rec.location_id ?? order.location_id,
					})),
				};
			}),
		);

		const enrichedRecommendations = await enrichComponentRecommendations(
			upstreamResults.flatMap((result) => result.recommendations),
			supabase,
		);
		const recommendationsByItemId = new Map<number, typeof enrichedRecommendations>();
		for (const recommendation of enrichedRecommendations) {
			if (typeof recommendation.itemId !== "number") continue;
			const list = recommendationsByItemId.get(recommendation.itemId) ?? [];
			list.push(recommendation);
			recommendationsByItemId.set(recommendation.itemId, list);
		}

		res.json({
			ok: true,
			model,
			locationId: order.location_id,
			componentTopK,
			items: order.items.map((item) => ({
				itemId: item.item_id,
				recommendations: recommendationsByItemId.get(item.item_id) ?? [],
			})),
			metadata: {
				customerId,
				orderId: order.order_id,
				requestedUserKey: resolvedIdentity.requestedUserKey,
				effectiveUserKey: resolvedIdentity.effectiveUserKey,
				resolvedUserKey: resolvedIdentity.resolvedUserKey ?? null,
				resolutionSource: resolvedIdentity.resolutionSource,
				upstream: upstreamResults.map((result) => ({
					itemId: result.itemId,
					metadata: result.metadata,
				})),
			},
		});
	} catch (error: any) {
		console.error("[RECOMMENDATIONS_CUSTOMIZE_CART] Error:", error);
		res.status(502).json({
			error: error?.message ?? "Failed to fetch cart customization recommendations",
		});
	}
});

router.post("/", async (req, res) => {
	try {
		const parsedRequest = RecommendationRequestSchema.safeParse(req.body);
		if (!parsedRequest.success) {
			res.status(400).json({
				error: "Invalid recommendation request",
				details: parsedRequest.error.flatten(),
			});
			return;
		}

		const request = parsedRequest.data;

		const access = await assertLocationAccess(
			request.locationId,
			(req as any).auth as AuthContext,
		);
		if (!access.ok) {
			res.status(access.status).json({ error: access.error });
			return;
		}

		const resolvedIdentity = await resolveRecommendationIdentity(supabase, {
			userKey: customerUserKey(request.customerId),
			locationId: request.locationId,
		});
		const upstreamStartedAt = Date.now();
		const mlResult = await fetchSimultaneousRecommendations({
			customerId: resolvedIdentity.effectiveUserKey,
			locationId: request.locationId,
			topK: request.topK,
			componentTopK: request.componentTopK,
			currentModificationsByItem: toMlCurrentModificationsByItem(
				request.currentModificationsByItem,
			),
			seed: request.seed,
			includeComponents: request.includeComponents,
		});
		const upstreamMs = Date.now() - upstreamStartedAt;

		const itemRows = request.includeComponents
			? mlResult.items
			: [...mlResult.recommendations.top, ...mlResult.recommendations.discover];
		const enrichmentStartedAt = Date.now();
		const items = await enrichSimultaneousItems(itemRows, supabase);
		const enrichmentMs = Date.now() - enrichmentStartedAt;
		const bucketedItems = bucketSimultaneousItems(items);

		const metadata: Record<string, unknown> = {
			...(mlResult.metadata ?? {}),
			customerId: request.customerId,
			requestedUserKey: resolvedIdentity.requestedUserKey,
			effectiveUserKey: resolvedIdentity.effectiveUserKey,
			resolvedUserKey: resolvedIdentity.resolvedUserKey ?? null,
			resolutionSource: resolvedIdentity.resolutionSource,
			includeComponents: request.includeComponents,
			nodeTimingsMs: {
				upstream: upstreamMs,
				enrichment: enrichmentMs,
			},
		};

		if (!request.includeComponents) {
			res.json({
				ok: true,
				foodspaceDim: mlResult.foodspace_dim,
				locationId: mlResult.location_id,
				topK: mlResult.top_k,
				includeComponents: false,
				recommendations: {
					top: bucketedItems.top,
					discover: bucketedItems.discover,
					common: bucketedItems.common,
				},
				metadata,
			});
			return;
		}

		const payload = {
			ok: true,
			foodspaceDim: mlResult.foodspace_dim,
			locationId: mlResult.location_id,
			topK: mlResult.top_k,
			componentTopK: mlResult.component_top_k,
			includeComponents: true,
			recommendations: bucketedItems,
			items,
			metadata,
		};
		metadata.estimatedResponseBytes = Buffer.byteLength(
			JSON.stringify(payload),
			"utf8",
		);
		res.json(payload);
	} catch (error: any) {
		console.error("[RECOMMENDATIONS] Error:", error);
		res.status(502).json({
			error: error?.message ?? "Failed to fetch recommendations",
		});
	}
});

export default router;
