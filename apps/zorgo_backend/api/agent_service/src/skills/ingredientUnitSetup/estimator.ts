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
	const key = apiKey || process.env.GEMINI_API_KEY;

	if (!key) {
		console.warn("[AI] No API key, using fallback unit estimate");
		return { unitName: packagingDescription.split(" ").pop() ?? "unit", gramsPerUnit: 1000 };
	}

	const prompt = `You are a restaurant supply expert. A restaurant receives "${ingredientName}" and describes the packaging as: "${packagingDescription}".

Determine the unit name (singular, e.g. "bag", "case", "box") and the total weight in grams of ONE such unit.

Respond with ONLY a JSON object, no markdown: {"unitName": "bag", "gramsPerUnit": 2268}`;

	try {
		const genAI = new GoogleGenerativeAI(key);
		const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
		const result = await model.generateContent(prompt);
		const text = result.response.text().trim();
		const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "");
		const parsed: { unitName: string; gramsPerUnit: number } = JSON.parse(cleaned);

		if (!parsed.unitName || typeof parsed.gramsPerUnit !== "number" || parsed.gramsPerUnit <= 0) {
			throw new Error("Invalid AI response format");
		}

		return parsed;
	} catch (err) {
		console.error("[AI] Unit estimation failed, using heuristic:", err);
		const lower = packagingDescription.toLowerCase();
		for (const [unit, grams] of Object.entries(FALLBACK_GRAMS)) {
			if (lower.includes(unit)) return { unitName: unit, gramsPerUnit: grams };
		}
		return { unitName: "unit", gramsPerUnit: 1000 };
	}
}
