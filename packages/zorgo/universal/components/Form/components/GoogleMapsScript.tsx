"use client";

import { useEffect } from "react";
import { loadGoogleMapsScript } from "../../../lib/maps/googlePlaces";

export default function GoogleMapsScript() {
	useEffect(() => {
		const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
		if (apiKey) loadGoogleMapsScript(apiKey)
			.then(() => window.dispatchEvent(new Event("google-maps-loaded")))
			.catch(() => { });
	}, []);
	return null;
}
