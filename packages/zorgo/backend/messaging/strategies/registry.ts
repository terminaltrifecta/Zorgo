import type { StrategyDefinition } from "./types";

const registry = new Map<string, StrategyDefinition>();

export function registerStrategy(strategy: StrategyDefinition): void {
	if (registry.has(strategy.id)) {
		throw new Error(`Duplicate strategy id registered: ${strategy.id}`);
	}
	registry.set(strategy.id, strategy);
}

export function getStrategy(id: string): StrategyDefinition | undefined {
	return registry.get(id);
}

export function listStrategies(): StrategyDefinition[] {
	return Array.from(registry.values());
}

export function clearStrategies(): void {
	registry.clear();
}
