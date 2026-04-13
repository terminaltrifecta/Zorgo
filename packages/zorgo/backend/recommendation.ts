import {
	OrderComponent,
	RecommendationMetadata,
	RecommendationRequest,
	RecommendationResult,
	RecommendationStrategy,
} from "../universal/interfaces";
import { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const MAX_TOP_K = 25;
const SUPPORTED_STRATEGY: RecommendationStrategy = "top_items";

function normalizePath(path: string) {
	return path.startsWith("/") ? path : `/${path}`;
}

function resolveRecommendationServiceUrl() {
	const baseUrl = process.env.PYTHON_ML_API_URL || "http://localhost:8000";
	const path = process.env.PYTHON_ML_RECOMMENDATIONS_PATH || "/recommendations";

	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(path)}`;
}

const mlRecommendationSchema = z.object({
	item_id: z.number().int().positive(),
	score: z.number().finite().optional(),
	probability: z.number().finite().optional(),
	final_score: z.number().finite().optional(),
	ingredient_score: z.number().finite().optional(),
	molecular_score: z.number().finite().optional(),
	model: z.string().trim().min(1).optional(),
	checkpoint_version: z.string().trim().min(1).optional(),
});

const mlMetadataSchema = z
	.object({
		model: z.string().trim().min(1).optional(),
		embedding_dim: z.number().int().positive().optional(),
		checkpoint_path: z.string().trim().min(1).optional().nullable(),
		checkpoint_name: z.string().trim().min(1).optional().nullable(),
		checkpoint_version: z.string().trim().min(1).optional().nullable(),
		scorer: z.string().trim().min(1).optional(),
		served_at: z.string().trim().min(1).optional(),
		location_id: z.number().int().positive().optional(),
	})
	.nullable()
	.optional();

const mlResponseSchema = z.object({
	recommendations: z.array(mlRecommendationSchema),
	strategy: z.literal(SUPPORTED_STRATEGY).optional(),
	metadata: mlMetadataSchema,
});

export type MlRecommendationRow = z.infer<typeof mlRecommendationSchema>;

export interface MlRecommendationResponse {
	ok: true;
	locationId: number;
	strategy: RecommendationStrategy;
	recommendations: MlRecommendationRow[];
	metadata?: RecommendationMetadata | null;
	activePersonality: null;
}

function mapMlMetadata(
	rawMetadata: z.infer<typeof mlMetadataSchema>,
	locationId: number,
): RecommendationMetadata | null {
	if (!rawMetadata) {
		return null;
	}

	const {
		embedding_dim,
		checkpoint_path,
		checkpoint_name,
		checkpoint_version,
		location_id,
		served_at,
		...rest
	} = rawMetadata;

	const resolvedLocationId = location_id ?? locationId;

	return {
		...rest,
		embeddingDim: embedding_dim,
		checkpointPath: checkpoint_path ?? null,
		checkpointName: checkpoint_name ?? null,
		checkpointVersion: checkpoint_version ?? null,
		servedAt: served_at,
		locationId: resolvedLocationId,
	};
}

export async function getRecommendations(
	request: RecommendationRequest,
): Promise<MlRecommendationResponse> {
	const { locationId } = request;
	const strategy = request.strategy ?? SUPPORTED_STRATEGY;

	if (!Number.isInteger(locationId) || locationId <= 0) {
		throw new Error("Recommendation request is missing a valid locationId");
	}

	if (strategy !== SUPPORTED_STRATEGY) {
		throw new Error(`Recommendation strategy '${strategy}' is not supported`);
	}

	const url = resolveRecommendationServiceUrl();
	const topK = Math.min(MAX_TOP_K, Math.max(1, Math.trunc(request.topK ?? 5)));

	const upstreamBody = {
		user_key: request.userKey,
		location_id: locationId,
		top_k: topK,
		strategy,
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
			: `Recommendation service returned ${response.status}`;

		throw new Error(
			message ?? `Recommendation service returned ${response.status}`,
		);
	}

	const parsed = mlResponseSchema.safeParse(rawPayload);
	if (!parsed.success) {
		throw new Error("Recommendation service returned an invalid payload");
	}

	const metadata = mapMlMetadata(parsed.data.metadata, locationId);

	return {
		ok: true,
		locationId,
		strategy,
		recommendations: parsed.data.recommendations,
		metadata,
		activePersonality: null,
	};
}

export async function processRecommendations(
	rawResults: MlRecommendationRow[],
	supabase: SupabaseClient,
): Promise<RecommendationResult[]> {
	if (rawResults.length === 0) return [];

	const itemIds = Array.from(new Set(rawResults.map((row) => row.item_id)));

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
		{
			name: string;
			price: number;
			base_items?: { base_item_id: number } | { base_item_id: number }[] | null;
		}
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
			const itemId = rec.item_id;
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
				final_score: rec.final_score,
				score: rec.score,
				probability: rec.probability,
				ingredient_score: rec.ingredient_score,
				molecular_score: rec.molecular_score,
				base_item_id: baseItem?.base_item_id ?? itemId,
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
