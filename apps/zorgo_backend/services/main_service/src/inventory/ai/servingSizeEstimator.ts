import { GoogleGenerativeAI } from "@google/generative-ai";

export interface GramEstimate {
	ingredientId: number;
	name: string;
	grams: number;
}

export interface ServingSizeInput {
	componentName: string;
	ingredients: { ingredientId: number; name: string }[];
}

const DEFAULT_GRAMS = 30;

export async function estimateServingSizes(
	input: ServingSizeInput,
	apiKey?: string,
): Promise<GramEstimate[]> {
	const key = apiKey || process.env.GEMINI_API_KEY;

	if (!key) {
		console.warn("[AI] No API key provided, using fallback estimates");
		return input.ingredients.map((ing) => ({
			ingredientId: ing.ingredientId,
			name: ing.name,
			grams: DEFAULT_GRAMS,
		}));
	}

	const ingredientNames = input.ingredients.map((i) => i.name).join(", ");

	const prompt = `You are a restaurant portioning expert. For a restaurant component called "${input.componentName}" containing these ingredients: ${ingredientNames}

Estimate the grams per single serving for each ingredient. Use realistic restaurant portioning (not home cooking). Aim for accuracy — your best estimate of what a typical restaurant would actually use.

Respond with ONLY a JSON array, no markdown, no explanation. Each element must have "name" (exact ingredient name from above) and "grams" (number). Example:
[{"name": "tomatoes", "grams": 45}, {"name": "onions", "grams": 15}]`;

	try {
		const genAI = new GoogleGenerativeAI(key);
		const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
		const result = await model.generateContent(prompt);
		const text = result.response.text().trim();

		const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "");
		const parsed: { name: string; grams: number }[] = JSON.parse(cleaned);

		return input.ingredients.map((ing) => {
			const match = parsed.find(
				(p) => p.name.toLowerCase() === ing.name.toLowerCase(),
			);
			return {
				ingredientId: ing.ingredientId,
				name: ing.name,
				grams: match?.grams ?? DEFAULT_GRAMS,
			};
		});
	} catch (err) {
		console.error("[AI] Gemini call failed, using fallback:", err);
		return input.ingredients.map((ing) => ({
			ingredientId: ing.ingredientId,
			name: ing.name,
			grams: DEFAULT_GRAMS,
		}));
	}
}
