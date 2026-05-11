import type { Order } from "../../../universal";
import type { CustomerBehaviorTraits } from "../services/behaviorTraits";

/** Whether this strategy applies to this customer at fanout time. */
export type StrategyEligibility = {
	eligible: boolean;
	/** Used to rank candidate strategies. Higher = better fit. */
	score: number;
	reason?: string;
};

export type StrategyAction =
	{
			kind: "reorder_last";
			orderId: number;
			cartData: Order;
		}
	| {
			kind: "menu";
	  };

export type StrategyMessageParts = {
	hook?: string;
	core: string;
};

export type StrategyRenderContext = {
	franchiseId: number;
	franchiseName: string;
	customerId: number;
	firstName?: string | null;
	traits: CustomerBehaviorTraits;
	promotionId?: number | null;
};

/** Deterministic strategy result before the shared short-link CTA is appended. */
export type StrategyRenderResult = {
	strategyId: string;
	variantId: string;
	usedFallback: boolean;
	action: StrategyAction;
	message: StrategyMessageParts;
};

export type StrategyDefinition = {
	id: string;
	description: string;
	/**
	 * Given traits, returns whether this strategy is a good fit + score.
	 * Fanout picks the highest-scoring eligible strategy per customer.
	 */
	evaluate(traits: CustomerBehaviorTraits): StrategyEligibility;

	/**
	 * Produces deterministic message parts and a short-link action for this
	 * customer. The SMS executor appends the standardized CTA.
	 */
	render(context: StrategyRenderContext): Promise<StrategyRenderResult>;
};
