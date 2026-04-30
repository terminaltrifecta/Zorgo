import { GoogleGenerativeAI } from "@google/generative-ai";

export interface UnitEstimate {
	unitName: string;
	gramsPerUnit: number;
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
	ingredientName: string,
	packagingDescription: string,
	apiKey?: string,
): Promise<UnitEstimate> {
	const all = await estimateUnitOptions(ingredientName, packagingDescription, apiKey);
	return all[0];
}

/**
 * Returns 2–3 candidate units. First entry should be picked as the default.
 * AI failure → single fallback. Caller is responsible for storing them.
 */
export async function estimateUnitOptions(
	ingredientName: string,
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

	const prompt = `You are a restaurant supply expert. A restaurant receives "${ingredientName}" and describes the packaging as: "${packagingDescription}".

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
