import { z } from "zod";
import { actionable, build } from "../define";

const scope = { franchiseId: z.number(), locationId: z.number() };

export const inventory = build("inventory", {
	stock_changed: actionable(z.object(scope)),
	ingredient_added: actionable(
		z.object({
			...scope,
			locationIngredientId: z.number(),
			ingredientName: z.string(),
		}),
	),
	component_added: actionable(
		z.object({
			...scope,
			locationComponentId: z.number(),
			componentName: z.string(),
		}),
	),
});
