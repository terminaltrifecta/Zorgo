import { z } from "zod";
import {
	CustomerSchema,
	OrderComponentSchema,
	OrderItemSchema,
	OrderSchema,
	RuleSelectionSchema,
} from "./schemas";

export const MAX_SIMULTANEOUS_ITEM_COUNT = 5;
export const MAX_COMPONENT_RECOMMENDATION_COUNT = 3;

export const RecommendationSourceSchema = z.enum(["top", "discover", "common"]);
export const ComponentRecommendationActionSchema = z.enum(["add", "remove"]);
export const ComponentRecommendationModelSchema = z.enum(["32d", "128d"]);

export const CustomerIdSchema = z.coerce.number().int().positive();

export const CurrentModificationsSchema = z
	.object({
		components: z.array(OrderComponentSchema).optional(),
		selections: z.array(RuleSelectionSchema).optional(),
		removals: z.array(OrderComponentSchema).optional(),
	})
	.strict()
	.default({});

export const RecommendationCartItemSchema = OrderItemSchema.extend({
	removedComponents: z.array(OrderComponentSchema).optional(),
}).strict();

export const RecommendationCartOrderSchema = OrderSchema.extend({
	customer: CustomerSchema.extend({
		customer_id: CustomerIdSchema,
	}),
	location_id: z.coerce.number().int().positive(),
	items: z.array(RecommendationCartItemSchema).min(1),
}).strict();

export const RecommendationRequestSchema = z
	.object({
		customerId: CustomerIdSchema,
		locationId: z.coerce.number().int().positive(),
		topK: z.coerce.number().int().min(1).max(MAX_SIMULTANEOUS_ITEM_COUNT).optional(),
		componentTopK: z.coerce
			.number()
			.int()
			.min(1)
			.max(MAX_COMPONENT_RECOMMENDATION_COUNT)
			.optional(),
		includeComponents: z.boolean().default(true),
		currentModificationsByItem: z
			.record(z.string(), CurrentModificationsSchema)
			.optional(),
		seed: z.coerce.number().int().optional(),
	})
	.strict();

export const CustomizeCartRequestSchema = z
	.object({
		order: RecommendationCartOrderSchema,
		componentTopK: z.coerce
			.number()
			.int()
			.min(1)
			.max(MAX_COMPONENT_RECOMMENDATION_COUNT)
			.optional(),
		model: ComponentRecommendationModelSchema.optional(),
	})
	.strict();

export const RecommendedItemSchema = z.object({
	source: RecommendationSourceSchema,
	rank: z.number().int().positive(),
	itemId: z.number().int().positive(),
	name: z.string(),
	price: z.number().nullable(),
	baseItemId: z.number().int().positive(),
	score: z.number().optional(),
	probability: z.number().optional(),
	orderCount: z.number().optional(),
});

export const ComponentRecommendationSchema = z.object({
	rank: z.number().int().positive().optional(),
	action: ComponentRecommendationActionSchema,
	quantity: z.number(),
	score: z.number(),
	delta: z.number(),
	currentScore: z.number().optional(),
	baseItemScore: z.number().optional(),
	itemId: z.number().int().positive().optional(),
	locationId: z.number().int().positive().optional(),
	ruleId: z.number().int().positive().nullable(),
	optionId: z.number().int().positive().nullable(),
	groupName: z.string().nullable(),
	upchargePrice: z.number().nullable(),
	source: z.string().optional(),
	component: z.object({
		id: z.number().int().positive(),
		name: z.string(),
		servingWeight: z.number().nullable(),
		componentTypeId: z.number().int().positive().nullable(),
	}),
	rule: z
		.object({
			ruleId: z.number().int().positive(),
			groupName: z.string().nullable(),
			minSelection: z.number().nullable(),
			maxSelection: z.number().nullable(),
			includedQuantity: z.number().nullable(),
		})
		.nullable(),
});

export const RecommendedItemWithComponentsSchema = RecommendedItemSchema.extend({
	componentRecommendations: z.array(ComponentRecommendationSchema),
});

export const RecommendationBucketsSchema = <TItem extends z.ZodTypeAny>(
	itemSchema: TItem,
) =>
	z.object({
		top: z.array(itemSchema),
		discover: z.array(itemSchema),
		common: z.array(itemSchema),
	});

export const RecommendedItemBucketsSchema = RecommendationBucketsSchema(
	RecommendedItemSchema,
);

export const RecommendationMetadataSchema = z
	.object({
		customerId: z.number().int().positive().optional(),
		model: z.string().optional(),
		embeddingDim: z.number().int().positive().optional(),
		foodspaceDim: z.number().int().positive().optional(),
		checkpointPath: z.string().nullable().optional(),
		checkpointName: z.string().nullable().optional(),
		checkpointVersion: z.string().nullable().optional(),
		scorer: z.string().optional(),
		servedAt: z.string().optional(),
		locationId: z.number().int().positive().optional(),
		includeComponents: z.boolean().optional(),
		estimatedResponseBytes: z.number().int().nonnegative().optional(),
	})
	.catchall(z.unknown());

export const RecommendationResponseSchema = z.object({
	ok: z.boolean(),
	foodspaceDim: z.number().int().positive(),
	locationId: z.number().int().positive(),
	topK: z.number().int().positive(),
	componentTopK: z.number().int().positive().optional(),
	includeComponents: z.boolean(),
	recommendations: RecommendedItemBucketsSchema,
	items: z.array(RecommendedItemWithComponentsSchema).optional(),
	metadata: RecommendationMetadataSchema.nullable().optional(),
});

export const CustomizeCartResponseItemSchema = z.object({
	itemId: z.number().int().positive(),
	recommendations: z.array(ComponentRecommendationSchema),
});

export const CustomizeCartResponseSchema = z.object({
	ok: z.boolean(),
	model: ComponentRecommendationModelSchema,
	locationId: z.number().int().positive(),
	componentTopK: z.number().int().positive(),
	items: z.array(CustomizeCartResponseItemSchema),
	metadata: RecommendationMetadataSchema.nullable().optional(),
});

export const MlComponentRecommendationSchema = z.object({
	rank: z.number().int().positive().optional(),
	action: ComponentRecommendationActionSchema,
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

export const MlSimultaneousItemRecommendationSchema = z.object({
	source: RecommendationSourceSchema,
	rank: z.number().int().positive(),
	item_id: z.number().int().positive(),
	name: z.string().nullable().optional(),
	score: z.number().optional(),
	probability: z.number().optional(),
	order_count: z.number().optional(),
	component_recommendations: z.array(MlComponentRecommendationSchema).optional(),
});

export const MlMetadataSchema = z
	.record(z.string(), z.unknown())
	.nullable()
	.optional();

export const MlComponentResponseSchema = z.object({
	status: z.string().optional(),
	model: z.string().optional(),
	customer_id: z.union([z.string(), z.number()]).optional(),
	location_id: z.number().int().positive().optional(),
	item_id: z.number().int().positive().optional(),
	top_k: z.number().int().positive().optional(),
	recommendations: z.array(MlComponentRecommendationSchema),
	metadata: MlMetadataSchema,
	error: z.string().nullable().optional(),
});

export const MlSimultaneousResponseSchema = z.object({
	status: z.string().optional(),
	foodspace_dim: z.coerce.number().int(),
	customer_id: z.union([z.string(), z.number()]).optional(),
	location_id: z.number().int().positive(),
	top_k: z.number().int().positive(),
	component_top_k: z.number().int().nonnegative(),
	recommendations: z.object({
		top: z.array(MlSimultaneousItemRecommendationSchema),
		discover: z.array(MlSimultaneousItemRecommendationSchema),
		common: z.array(MlSimultaneousItemRecommendationSchema),
	}),
	items: z.array(MlSimultaneousItemRecommendationSchema),
	metadata: MlMetadataSchema,
	error: z.string().nullable().optional(),
});

export type RecommendationSource = z.infer<typeof RecommendationSourceSchema>;
export type ComponentRecommendationAction = z.infer<
	typeof ComponentRecommendationActionSchema
>;
export type ComponentRecommendationModel = z.infer<
	typeof ComponentRecommendationModelSchema
>;
export type CurrentModifications = z.output<typeof CurrentModificationsSchema>;
export type RecommendationCartItem = z.output<typeof RecommendationCartItemSchema>;
export type RecommendationCartOrder = z.output<typeof RecommendationCartOrderSchema>;
export type RecommendationRequest = Omit<
	z.output<typeof RecommendationRequestSchema>,
	"includeComponents"
> & {
	includeComponents?: boolean;
};
export type ParsedRecommendationRequest = z.output<typeof RecommendationRequestSchema>;
export type CustomizeCartRequest = z.output<typeof CustomizeCartRequestSchema>;
export type ParsedCustomizeCartRequest = z.output<typeof CustomizeCartRequestSchema>;
export type CustomizeCartResponseItem = z.infer<typeof CustomizeCartResponseItemSchema>;
export type CustomizeCartResponse = z.infer<typeof CustomizeCartResponseSchema>;
export type RecommendedItem = z.infer<typeof RecommendedItemSchema>;
export type ComponentRecommendation = z.infer<typeof ComponentRecommendationSchema>;
export type RecommendedItemWithComponents = z.infer<
	typeof RecommendedItemWithComponentsSchema
>;
export type RecommendationBuckets<TItem = RecommendedItem> = {
	top: TItem[];
	discover: TItem[];
	common: TItem[];
};
export type RecommendationMetadata = z.infer<typeof RecommendationMetadataSchema>;
export type RecommendationResponse = z.infer<typeof RecommendationResponseSchema>;
export type MlComponentRecommendation = z.infer<typeof MlComponentRecommendationSchema>;
export type MlSimultaneousItemRecommendation = z.infer<
	typeof MlSimultaneousItemRecommendationSchema
>;
export type MlComponentResponse = z.infer<typeof MlComponentResponseSchema>;
export type MlSimultaneousResponse = z.infer<typeof MlSimultaneousResponseSchema>;
