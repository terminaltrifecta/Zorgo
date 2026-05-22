import {
	habitBuilderStrategy,
	promotionalBlastStrategy,
	routineRescuerStrategy,
} from "./definitions";
import type { StrategyDefinition, StrategyMessageParts } from "./types";
import type { CustomerBehaviorTraits } from "../services/behaviorTraits";

// Ordered by descending priority. promotionalBlast has score 1 so it only
// wins as a last-resort fallback when no targeted strategy applies.
export const STRATEGIES = [
	habitBuilderStrategy,
	routineRescuerStrategy,
	promotionalBlastStrategy,
] as const satisfies readonly StrategyDefinition[];

export const STRATEGY_BY_ID = new Map(
	STRATEGIES.map((strategy) => [strategy.id, strategy]),
);

export function getStrategy(id: string): StrategyDefinition | undefined {
	return STRATEGY_BY_ID.get(id);
}

export function listStrategies(): StrategyDefinition[] {
	return [...STRATEGIES];
}

export function formatStrategyMessage(message: StrategyMessageParts): string {
	return [message.hook, message.core]
		.map((part) => part?.trim())
		.filter((part): part is string => !!part)
		.join(" ");
}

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
}): StrategySelection | null {
	const { traits, overrideId } = params;

	const override = overrideId ? getStrategy(overrideId) : undefined;
	const result = override?.evaluate(traits);

	if (overrideId && override && result?.eligible) {
		return { strategy: override, score: result.score, reason: result.reason };
	}

	let best: StrategySelection | null = null;
	for (const strategy of STRATEGIES) {
		const evaluation = strategy.evaluate(traits);
		if (!evaluation.eligible) continue;

		if (!best || evaluation.score > best.score) {
			best = {
				strategy,
				score: evaluation.score,
				reason: evaluation.reason,
			};
		}
	}

	return best;
}

export type {
	StrategyDefinition,
	StrategyEligibility,
	StrategyAction,
	StrategyMessageParts,
	StrategyRenderContext,
	StrategyRenderResult,
} from "./types";
export {
	habitBuilderStrategy,
	promotionalBlastStrategy,
	routineRescuerStrategy,
} from "./definitions";
