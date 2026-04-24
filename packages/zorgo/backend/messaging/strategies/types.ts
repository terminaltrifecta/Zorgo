import type { ShortUrlDestination } from "../../../universal";
import type { OutboundMessageChannel } from "../../../universal";

/**
 * Describes a customer in a shape strategies can filter/inspect without
 * re-querying the DB. Computed on demand during fanout.
 */
export type CustomerBehaviorTraits = {
	customerId: number;
	franchiseId: number;
	orderCount: number;
	lastOrderAt: Date | null;
	avgOrderValueCents: number;
	daysSinceLastOrder: number | null;
	avgDaysBetweenOrders: number | null;
	/** Past order timestamps, used for probabilistic send-time sampling. */
	pastOrderTimestamps: Date[];
	favoriteLocationId: number | null;
	lunchVsDinnerBias: "lunch" | "dinner" | "mixed" | "unknown";
};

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
	/** Any run-level cached content (theme, fallback copy, etc). */
	runContent?: {
		theme?: string;
		fallbackText?: string;
	};
};

/** Result of rendering a strategy for one customer before AI refinement. */
export type StrategyRenderResult = {
	text: string;
	subject?: string;
	destination: ShortUrlDestination;
	/** Identifier used on the content_variant in the outbound message. */
	variantId: string;
	/** Whether this render already called recommendations. */
	usedRecommendations?: boolean;
	metadata?: Record<string, unknown>;
};

export type StrategyDefinition = {
	id: string;
	description: string;
	/** Channels this strategy supports today. */
	allowedChannels: OutboundMessageChannel[];
	allowsRecipientAi: boolean;
	/** Whether the strategy benefits from item recommendations. */
	consultsRecommendations: boolean;
	/**
	 * Given traits, returns whether this strategy is a good fit + score.
	 * Fanout picks the highest-scoring eligible strategy per customer.
	 */
	evaluate(traits: CustomerBehaviorTraits): StrategyEligibility;

	/**
	 * Produces the deterministic template text / destination for this
	 * customer. AI can optionally refine the returned text later.
	 */
	render(context: StrategyRenderContext): Promise<StrategyRenderResult>;
};
