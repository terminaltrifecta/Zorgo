/** Uses the Google Maps Geocoding service (loaded via loadGoogleMapsScript) to resolve an address to lat/lng. */
export async function geocodeAddressWithMapsApi(
	address: string,
): Promise<{ lat: number; lng: number } | null> {
	if (typeof window === "undefined") return null;

	const maps = (
		window as unknown as {
			google?: {
				maps?: {
					Geocoder?: new () => {
						geocode: (
							request: { address: string },
							callback: (
								results: Array<{
									geometry: { location: { lat: () => number; lng: () => number } };
								}> | null,
								status: string,
							) => void,
						) => void;
					};
				};
			};
		}
	).google?.maps;

	const Geocoder = maps?.Geocoder;
	if (!Geocoder) return null;

	return new Promise((resolve) => {
		const geocoder = new Geocoder();
		geocoder.geocode({ address }, (results, status) => {
			if (status === "OK" && results && results[0]) {
				const loc = results[0].geometry.location;
				resolve({ lat: loc.lat(), lng: loc.lng() });
			} else {
				resolve(null);
			}
		});
	});
}
