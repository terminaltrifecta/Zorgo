import {
	listStrategies,
	registerStrategy,
} from "./registry";
import {
	promoPushStrategy,
	reactivateOneHitStrategy,
	reorderNudgeStrategy,
	winBackRegularsStrategy,
} from "./definitions";
import type {
	CustomerBehaviorTraits,
	StrategyDefinition,
} from "./types";

// Register the Zorgo-curated strategies exactly once, on module load.
let initialized = false;
function ensureDefaults() {
	if (initialized) return;
	initialized = true;
	registerStrategy(reorderNudgeStrategy);
	registerStrategy(promoPushStrategy);
	registerStrategy(winBackRegularsStrategy);
	registerStrategy(reactivateOneHitStrategy);
}
ensureDefaults();

export type StrategySelection = {
	strategy: StrategyDefinition;
	score: number;
	reason?: string;
};

/**
 * Chooses the highest-scoring eligible strategy for a customer.
 *
 * When `overrideId` is provided, only that strategy is considered if it
 * is eligible; otherwise fanout will fall back to free selection.
 */
export function selectStrategyForCustomer(params: {
	traits: CustomerBehaviorTraits;
	overrideId?: string | null;
	hasRunPromotion?: boolean;
}): StrategySelection | null {
	ensureDefaults();
	const { traits, overrideId, hasRunPromotion } = params;

	const candidates = listStrategies();


	const override = candidates.find((s) => s.id === overrideId);
	const result = override?.evaluate(traits);

	if (overrideId && override && result) {
		return {
			strategy: override,
			score: result.score,
			reason: result.reason,
		};
	}

	let best: StrategySelection | null = null;
	for (const strategy of candidates) {
		const evaluation = strategy.evaluate(traits);
		if (!evaluation.eligible) continue;
		let score = evaluation.score;

		// Small boost for strategies that explicitly want a promo
		// when the run is pushing one.
		if (hasRunPromotion && strategy.id === "promoPush") score += 5;

		if (!best || score > best.score) {
			best = {
				strategy,
				score,
				reason: evaluation.reason,
			};
		}
	}

	return best;
}

export { registerStrategy, listStrategies, getStrategy } from "./registry";
export type {
	StrategyDefinition,
	StrategyEligibility,
	StrategyRenderContext,
	StrategyRenderResult,
	CustomerBehaviorTraits,
} from "./types";
export {
	reorderNudgeStrategy,
	promoPushStrategy,
	winBackRegularsStrategy,
	reactivateOneHitStrategy,
} from "./definitions";
