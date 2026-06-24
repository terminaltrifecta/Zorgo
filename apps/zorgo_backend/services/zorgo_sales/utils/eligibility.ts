export function buildPrompt(place: any): string {
	const reviews = (place.reviews ?? [])
		.slice(0, 5)
		.map((r: any) => `  - "${(r.text ?? "").slice(0, 200)}" (${r.rating}★)`)
		.join("\n");

	return `You are a Zorgo sales intelligence agent researching a restaurant for our sales team.
Zorgo sells: POS system (replaces Toast, Square, Clover, Lightspeed), kiosk ordering, and restaurant websites with online ordering.

Use your web_search tool to research this restaurant's current tech stack, monthly costs, owner background, and chain size. Be thorough — find their actual POS provider, website platform, online ordering setup, and any contract/lock-in details.

--- RESTAURANT ---
Name: ${place.name}
Address: ${place.formatted_address}
Phone: ${place.formatted_phone_number ?? "unknown"}
Website: ${place.website ?? "none"}
Rating: ${place.rating}/5 (${place.user_ratings_total} reviews)
Recent Reviews:
${reviews || "  none"}

Summarize everything you find in detail. Include specific provider names, estimated costs, owner intel, and anything relevant to a sales pitch.`;
}
