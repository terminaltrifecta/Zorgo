import { GoogleGenerativeAI } from "@google/generative-ai";

export interface UnitEstimate {
	unitName: string;
	gramsPerUnit: number;
}

export interface ServingsEstimate {
	servingsPerItem: number;
	reasoning?: string;
}

const FALLBACK_GRAMS: Record<string, number> = {
	bag: 2268,
	case: 9072,
	box: 4536,
	lb: 454,
	kg: 1000,
	oz: 28,
	each: 200,
};

export async function estimateUnitGrams(
	itemName: string,
	packagingDescription: string,
	apiKey?: string,
): Promise<UnitEstimate> {
	const all = await estimateUnitOptions(itemName, packagingDescription, apiKey);
	return all[0]!;
}

/**
 * Returns 2–3 candidate units. First entry should be picked as the default.
 * AI failure → single fallback. Caller is responsible for storing them.
 */
export async function estimateUnitOptions(
	itemName: string,
	packagingDescription: string,
	apiKey?: string,
): Promise<UnitEstimate[]> {
	const key = apiKey || process.env.GEMINI_API_KEY;
	const fallback = (): UnitEstimate[] => {
		const lower = packagingDescription.toLowerCase();
		for (const [unit, grams] of Object.entries(FALLBACK_GRAMS)) {
			if (lower.includes(unit)) return [{ unitName: unit, gramsPerUnit: grams }];
		}
		return [{ unitName: packagingDescription.split(" ").pop() ?? "unit", gramsPerUnit: 1000 }];
	};

	if (!key) {
		console.warn("[AI] No API key, using fallback unit estimate");
		return fallback();
	}

	const prompt = `You are a restaurant supply expert. A restaurant receives "${itemName}" and describes the packaging as: "${packagingDescription}".

Suggest 2 or 3 useful counting units the owner might track this in (e.g. "case", "bag", "head", "lb"). Order them by what's most natural to count first. Each must include a singular unit name and the typical weight in grams of ONE such unit at this restaurant.

Respond with ONLY a JSON array, no markdown:
[{"unitName": "case", "gramsPerUnit": 9072}, {"unitName": "head", "gramsPerUnit": 250}]`;

	try {
		const genAI = new GoogleGenerativeAI(key);
		const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
		const result = await model.generateContent(prompt);
		const text = result.response.text().trim();
		const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "");
		const parsed = JSON.parse(cleaned);

		const arr = Array.isArray(parsed) ? parsed : [parsed];
		const valid = arr
			.filter((p: any): p is UnitEstimate =>
				p && typeof p.unitName === "string" && p.unitName.length > 0
				&& typeof p.gramsPerUnit === "number" && p.gramsPerUnit > 0,
			)
			.slice(0, 3);

		if (valid.length === 0) throw new Error("No valid AI estimates");
		return valid;
	} catch (err) {
		console.error("[AI] Unit estimation failed, using heuristic:", err);
		return fallback();
	}
}

/**
 * Returns 2–3 candidate `servings_per_item` values for a (item, component) pair.
 *
 * "1 serving" of the component is whatever weight `gramsPerServing` defines —
 * usually the sum of `component_ingredients.grams_per_serving` rows. The model
 * answers: "how many of those servings end up in one of these items?"
 *
 * AI failure → single conservative fallback (1.0). Caller decides what to do
 * with the candidates (typically: pre-fill row + offer alternates as chips).
 */
export async function estimateServingsPerItem(
	itemName: string,
	componentName: string,
	gramsPerServing: number,
	apiKey?: string,
): Promise<ServingsEstimate[]> {
	const key = apiKey || process.env.GEMINI_API_KEY;
	const fallback = (): ServingsEstimate[] => [
		{ servingsPerItem: 1, reasoning: "Default: one serving per item" },
	];

	if (!key) {
		console.warn("[AI] No API key, using fallback servings estimate");
		return fallback();
	}

	const servingDescription =
		gramsPerServing > 0 ? `${gramsPerServing}g` : "the default recipe weight";

	const prompt = `You are a restaurant operations expert helping size recipes.

A restaurant menu item called "${itemName}" contains a prep-ahead component called "${componentName}". One "serving" of "${componentName}" is ${servingDescription}.

Estimate how many servings of "${componentName}" go into ONE "${itemName}". Most items use 0.5 to 2 servings. Burritos and bowls typically use 1 full serving of a protein; tacos often use 0.5; family-size or double-meat items can use 1.5–2.

Return 2 or 3 plausible candidates ordered by likelihood. Each must include a positive number for servingsPerItem and a one-line reasoning.

Respond with ONLY a JSON array, no markdown:
[{"servingsPerItem": 1, "reasoning": "Standard burrito uses one full protein serving"}, {"servingsPerItem": 1.5, "reasoning": "Larger burrito with extra meat"}]`;

	try {
		const genAI = new GoogleGenerativeAI(key);
		const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
		const result = await model.generateContent(prompt);
		const text = result.response.text().trim();
		const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "");
		const parsed = JSON.parse(cleaned);

		const arr = Array.isArray(parsed) ? parsed : [parsed];
		const valid = arr
			.filter(
				(p: any): p is ServingsEstimate =>
					p &&
					typeof p.servingsPerItem === "number" &&
					p.servingsPerItem > 0 &&
					p.servingsPerItem < 20,
			)
			.map((p: any) => ({
				servingsPerItem: Math.round(p.servingsPerItem * 100) / 100,
				reasoning: typeof p.reasoning === "string" ? p.reasoning : undefined,
			}))
			.slice(0, 3);

		if (valid.length === 0) throw new Error("No valid AI servings estimates");
		return valid;
	} catch (err) {
		console.error("[AI] Servings estimation failed, using heuristic:", err);
		return fallback();
	}
}
