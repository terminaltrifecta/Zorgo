import { z } from "zod";
import { build } from "../define";

const scope = { franchiseId: z.number(), locationId: z.number() };

export const inventory = build("inventory", {
	stock_changed: z.object(scope),
	ingredient_added: z.object({
		...scope,
		locationIngredientId: z.number(),
		ingredientName: z.string(),
	}),
	component_added: z.object({
		...scope,
		locationComponentId: z.number(),
		componentName: z.string(),
	}),
});
