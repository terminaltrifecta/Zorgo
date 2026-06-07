import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
	MAX_COMPONENT_RECOMMENDATION_COUNT,
	MAX_SIMULTANEOUS_ITEM_COUNT,
	MlComponentRecommendationSchema,
	MlComponentResponseSchema,
	MlSimultaneousResponseSchema,
	type ComponentRecommendationModel,
	type MlComponentRecommendation,
	type MlSimultaneousItemRecommendation,
} from "../universal/recommendationSchemas";

export {
	MAX_COMPONENT_RECOMMENDATION_COUNT,
	MAX_SIMULTANEOUS_ITEM_COUNT,
	type ComponentRecommendationModel,
} from "../universal/recommendationSchemas";

function normalizePath(path: string) {
	return path.startsWith("/") ? path : `/${path}`;
}

export function resolveSimultaneousRecommendationServiceUrl() {
	const baseUrl = process.env.PYTHON_ML_API_URL || "http://localhost:8000";
	const path =
		process.env.PYTHON_ML_SIMULTANEOUS_RECOMMENDATIONS_PATH ||
		"/simultaneous-suggestions-and-component-edits";
	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(path)}`;
}

export function resolveComponentRecommendationServiceUrl(model: ComponentRecommendationModel) {
	const baseUrl = process.env.PYTHON_ML_API_URL || "http://localhost:8000";
	const explicitPath = process.env.PYTHON_ML_COMPONENT_RECOMMENDATIONS_PATH;
	const defaultPath =
		model === "128d"
			? "/component-recommendations/128"
			: "/component-recommendations/32";

	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(explicitPath || defaultPath)}`;
}

async function parseJsonResponseOrThrow(
	response: Response,
	serviceName: string,
) {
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
			: `${serviceName} returned ${response.status}`;
		throw new Error(message ?? `${serviceName} returned ${response.status}`);
	}

	return rawPayload;
}

export async function fetchSimultaneousRecommendations(input: {
	customerId: string | number;
	locationId: number;
	topK?: number;
	componentTopK?: number;
	currentModificationsByItem?: Record<string, unknown>;
	seed?: number;
	includeComponents?: boolean;
}) {
	const topK = Math.min(
		MAX_SIMULTANEOUS_ITEM_COUNT,
		Math.max(1, Math.trunc(input.topK ?? MAX_SIMULTANEOUS_ITEM_COUNT)),
	);
	const componentTopK = Math.min(
		MAX_COMPONENT_RECOMMENDATION_COUNT,
		Math.max(1, Math.trunc(input.componentTopK ?? MAX_COMPONENT_RECOMMENDATION_COUNT)),
	);
	const response = await fetch(resolveSimultaneousRecommendationServiceUrl(), {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			customer_id: input.customerId,
			location_id: input.locationId,
			top_k: topK,
			component_top_k: componentTopK,
			current_modifications_by_item: input.currentModificationsByItem ?? {},
			seed: input.seed,
			include_components: input.includeComponents ?? true,
		}),
	});

	const rawPayload = await parseJsonResponseOrThrow(
		response,
		"Simultaneous recommendation service",
	);
	const parsed = MlSimultaneousResponseSchema.safeParse(rawPayload);
	if (!parsed.success) {
		throw new Error("Simultaneous recommendation service returned an invalid payload");
	}
	if (parsed.data.status === "error" || parsed.data.error) {
		throw new Error(parsed.data.error ?? "Simultaneous recommendation service failed");
	}
	return parsed.data;
}

export async function fetchComponentRecommendations(input: {
	customerId: string | number;
	locationId: number;
	itemId: number;
	currentModifications?: unknown;
	topK?: number;
	model?: ComponentRecommendationModel;
}) {
	const model = input.model ?? "32d";
	const topK = Math.min(
		MAX_COMPONENT_RECOMMENDATION_COUNT,
		Math.max(1, Math.trunc(input.topK ?? MAX_COMPONENT_RECOMMENDATION_COUNT)),
	);
	const response = await fetch(resolveComponentRecommendationServiceUrl(model), {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			customer_id: input.customerId,
			location_id: input.locationId,
			item: input.itemId,
			current_modifications: input.currentModifications ?? {},
			top_k: topK,
			model,
		}),
	});

	const rawPayload = await parseJsonResponseOrThrow(
		response,
		"Component recommendation service",
	);
	const parsed = MlComponentResponseSchema.safeParse(rawPayload);
	if (!parsed.success) {
		throw new Error("Component recommendation service returned an invalid payload");
	}
	if (parsed.data.status === "error" || parsed.data.error) {
		throw new Error(parsed.data.error ?? "Component recommendation service failed");
	}
	return parsed.data;
}

export async function enrichComponentRecommendations(
	recommendations: MlComponentRecommendation[],
	supabase: SupabaseClient,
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
			.select("id, name, serving_weight, component_type_id")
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
	});
}

export async function enrichSimultaneousItems(
	rawItems: MlSimultaneousItemRecommendation[],
	supabase: SupabaseClient,
) {
	const itemIds = Array.from(new Set(rawItems.map((row) => row.item_id)));
	const componentRows = rawItems.flatMap((row) => row.component_recommendations ?? []);

	const itemsResult =
		itemIds.length > 0
			? await supabase
					.from("items")
					.select("item_id, name, price, base_item_id")
					.in("item_id", itemIds)
			: { data: [], error: null };

	if (itemsResult.error || !itemsResult.data) {
		throw new Error(
			`Failed to enrich simultaneous recommendations: ${itemsResult.error?.message ?? "items query failed"}`,
		);
	}

	const itemMap = new Map<number, any>(
		itemsResult.data.map((row: any) => [row.item_id, row] as const),
	);
	const enrichedComponents = await enrichComponentRecommendations(
		componentRows.map((row) => MlComponentRecommendationSchema.parse(row)),
		supabase,
	);
	const componentsByItemId = new Map<number, typeof enrichedComponents>();
	for (const component of enrichedComponents) {
		if (typeof component.itemId !== "number") continue;
		const list = componentsByItemId.get(component.itemId) ?? [];
		list.push(component);
		componentsByItemId.set(component.itemId, list);
	}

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
			componentRecommendations: componentsByItemId.get(item.item_id) ?? [],
		};
	});
}

export function bucketSimultaneousItems(
	items: Awaited<ReturnType<typeof enrichSimultaneousItems>>,
) {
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
