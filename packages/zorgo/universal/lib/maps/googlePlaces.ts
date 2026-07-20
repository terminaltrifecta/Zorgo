/** Loads Maps JavaScript API with Places library once per page. */
export function loadGoogleMapsScript(apiKey: string): Promise<void> {
	if (typeof window === "undefined") {
		return Promise.reject(new Error("Google Maps can only load in the browser"));
	}
	const w = window as Window & { google?: { maps?: { places?: unknown } } };
	if (w.google?.maps?.places) {
		return Promise.resolve();
	}
	return new Promise((resolve, reject) => {
		const existing = document.querySelector(
			'script[src^="https://maps.googleapis.com/maps/api/js"]',
		);
		if (existing) {
			existing.addEventListener("load", () => resolve(), { once: true });
			existing.addEventListener("error", () => reject(new Error("Maps script failed")), {
				once: true,
			});
			return;
		}
		const script = document.createElement("script");
		script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
		script.async = true;
		script.defer = true;
		script.onload = () => resolve();
		script.onerror = () => reject(new Error("Failed to load Google Maps"));
		document.head.appendChild(script);
	});
}
