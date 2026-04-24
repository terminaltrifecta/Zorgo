import type { Order, OutboundMessageChannel } from "../../../universal";
import type { CustomerBehaviorTraits } from "../services/behaviorTraits";

/** Whether this strategy applies to this customer at fanout time. */
export type StrategyEligibility = {
	eligible: boolean;
	/** Used to rank candidate strategies. Higher = better fit. */
	score: number;
	reason?: string;
};

export type StrategyRenderContext = {
	franchiseId: number;
	franchiseName: string;
	customerId: number;
	traits: CustomerBehaviorTraits;
	/** Optional Zorgo-curated promo the run is pushing. */
	promotionId?: number | null;
};

/** Result of rendering a strategy for one customer before AI refinement. */
export type StrategyRenderResult = {
	text: string;
	subject?: string;
	variantId: string;
	usedFallback: boolean;
	orderId?: number | null;
	cartData?: Order | null;
	promotionId?: number | null;
	recommendationMetadata?: Record<string, unknown> | null;
};

export type StrategyDefinition = {
	id: string;
	description: string;
	/** Channels this strategy supports today. */
	allowedChannels: OutboundMessageChannel[];
	/** Whether the strategy benefits from item recommendations. */
	consultsRecommendations: boolean;
	shouldRefineForRecipient(traits: CustomerBehaviorTraits): boolean;
	/**
	 * Given traits, returns whether this strategy is a good fit + score.
	 * Fanout picks the highest-scoring eligible strategy per customer.
	 */
	evaluate(traits: CustomerBehaviorTraits): StrategyEligibility;

	/**
	 * Produces the deterministic template text / slug payload for this
	 * customer. AI can optionally refine the returned text later.
	 */
	render(context: StrategyRenderContext): Promise<StrategyRenderResult>;
};
