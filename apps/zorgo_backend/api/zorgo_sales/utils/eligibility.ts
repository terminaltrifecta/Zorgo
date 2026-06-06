export function buildPrompt(place: any): string {
	const reviews = (place.reviews ?? [])
		.slice(0, 5)
		.map((r: any) => `  - "${(r.text ?? "").slice(0, 200)}" (${r.rating}★)`)
		.join("\n");

	return `You are a Zorgo sales intelligence agent assessing a restaurant's fit for Zorgo's products:
- POS system (replaces Toast, Square, Clover, Lightspeed, etc.)
- Kiosk ordering (self-order tablets)
- Restaurant website with online ordering

Use your web_search tool to research this restaurant's current tech stack, pricing, owner background, and chain size.

--- RESTAURANT ---
Name: ${place.name}
Address: ${place.formatted_address}
Phone: ${place.formatted_phone_number ?? "unknown"}
Website: ${place.website ?? "none"}
Rating: ${place.rating}/5 (${place.user_ratings_total} reviews)
Recent Reviews:
${reviews || "  none"}`;
}
