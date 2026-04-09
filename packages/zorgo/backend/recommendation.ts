import { OrderComponent, RecommendationRequest, RecommendationResponse, RecommendationResult } from "../universal/interfaces";
import { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const MAX_TOP_K = 25;

function normalizePath(path: string) {
	return path.startsWith("/") ? path : `/${path}`;
}

function resolveRecommendationServiceUrl() {
	const baseUrl = process.env.PYTHON_ML_API_URL || "http://localhost:8000";
	const path = process.env.PYTHON_ML_RECOMMENDATIONS_PATH || "/recommendations";

	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(path)}`;
}

const mlResponseSchema = z.object({
	recommendations: z.array(z.any()),
	active_personality: z.any().optional().nullable(),
	error: z.string().optional(),
}).loose().or(z.array(z.any()).transform(arr => ({ recommendations: arr })));

export async function getRecommendations(
	request: RecommendationRequest,
): Promise<RecommendationResponse> {

	const strategy = request.strategy ?? "top_items";
	
	const url = resolveRecommendationServiceUrl();
	const topK = Math.min(MAX_TOP_K, Math.max(1, Math.trunc(request.topK ?? 5)));
	const sampleSize =
		strategy === "discover"
			? Math.max(1, Math.trunc(request.sampleSize ?? topK))
			: undefined;

	const upstreamBody = {
		user_key: request.userKey,
		restaurant_id: request.restaurantId,
		top_k: topK,
		strategy,
		...(sampleSize ? { sample_size: sampleSize } : {}),
		...(typeof request.seed === "number" ? { seed: request.seed } : {}),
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
		const parsedError = z.object({ error: z.string() }).safeParse(rawPayload);
		const message = parsedError.success 
			? parsedError.data.error 
			: `Recommendation service returned ${response.status}`;

		throw new Error(message);
	}

	const parsed = mlResponseSchema.safeParse(rawPayload);
	const recommendations = parsed.success ? (parsed.data.recommendations as RecommendationResult[]) : [];
	const activePersonality = parsed.success && "active_personality" in parsed.data ? parsed.data.active_personality : null;

	return {
		ok: true,
		restaurantId: request.restaurantId,
		strategy,
		recommendations,
		activePersonality,
	};
}

export async function processRecommendations(
	rawResults: RecommendationResult[],
	supabase: SupabaseClient,
): Promise<RecommendationResult[]> {
	if (rawResults.length === 0) return [];

	const itemIds = rawResults.map((r) => r.item.item_id);

	const [itemsResult, componentsResult] = await Promise.all([
		supabase
			.from("items")
			.select("item_id, name, price, base_items(base_item_id)")
			.in("item_id", itemIds),

		supabase
			.from("item_components")
			.select(
				"item_id, servings_per_item, components(id, name, price_per_serving, serving_weight, component_type_id, is_base)",
			)
			.in("item_id", itemIds),
	]);

	if (itemsResult.error || !itemsResult.data) {
		throw new Error(
			`Failed to enrich recommendations: ${itemsResult.error?.message ?? "items query failed"}`,
		);
	}

	if (componentsResult.error || !componentsResult.data) {
		throw new Error(
			`Failed to enrich recommendations: ${componentsResult.error?.message ?? "components query failed"}`,
		);
	}

	const itemMap = new Map<
		number,
		{ name: string; price: number; base_items?: { base_item_id: number } | { base_item_id: number }[] | null }
	>(itemsResult.data.map((row) => [row.item_id, row]));

	const componentsByItemId = new Map<number, typeof componentsResult.data>();
	for (const row of componentsResult.data) {
		const id = row.item_id;
		const list = componentsByItemId.get(id) ?? [];
		list.push(row);
		componentsByItemId.set(id, list);
	}

	return rawResults
		.map((rec) => {
			const itemId = rec.item.item_id;
			const itemRow = itemMap.get(itemId);
			if (!itemRow) return null;

			const componentRows = componentsByItemId.get(itemId) ?? [];
			const components: OrderComponent[] = componentRows
				.filter((r) => r.components)
				.map((r) => ({
					...(r.components as any), // Supabase joins can be tricky to type perfectly without generated types, but we avoid row: any
					quantity_servings: r.servings_per_item ?? 1,
				}));

			const baseItem = Array.isArray(itemRow.base_items) 
				? itemRow.base_items[0] 
				: itemRow.base_items;

			return {
				...rec,
				base_item_id: baseItem?.base_item_id ?? rec.base_item_id,
				item: {
					item_id: itemId,
					name: itemRow.name,
					quantity: 1,
					price: itemRow.price,
					components,
					selections: [],
					comments: "",
				},
			} as RecommendationResult;
		})
		.filter((r): r is RecommendationResult => r !== null);
}
