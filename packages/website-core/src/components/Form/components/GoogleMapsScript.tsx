"use client";

import { useEffect } from "react";
import { loadGoogleMapsScript } from "../../catering/loadGoogleMapsScript";

export default function GoogleMapsScript() {
	useEffect(() => {
		const apiKey = process.env.GOOGLE_MAPS_API_KEY;
		if (apiKey) loadGoogleMapsScript(apiKey).catch(() => { });
	}, []);
	return null;
}
