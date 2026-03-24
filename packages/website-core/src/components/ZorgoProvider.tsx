"use client";

import React, { useEffect, Suspense } from "react";
import {
	MenuStore,
	LocationStore,
	BrandingStore,
	PaymentStore,
	ZorgoConfig,
	WebsiteCoreStore,
} from "@zorgo/universal";
import { useTracking } from "../hooks/useTracking";
import { CookieConsent } from "./CookieConsent";

// useSearchParams inside useTracking needs its own Suspense boundary in the App Router.
function TrackingWithSearchParams() {
	useTracking();
	return null;
}

/**
 * Initializes zustand store for website core. Sets up the stores and initializes all necessary data.
 * @param apiKey - The Zorgo API key for the franchise
 * @param configProp - Special configurations & overrides for universal customization
 * @param children - The children to render
 */
export function ZorgoProvider({
	apiKey,
	configProp,
	children,
}: {
	apiKey?: string;
	configProp?: ZorgoConfig;
	children: React.ReactNode;
}) {
	apiKey = apiKey || process.env.NEXT_PUBLIC_ZORGO_API_KEY;

	if (!apiKey) {
		throw new Error("NEXT_PUBLIC_ZORGO_API_KEY is not set");
	}

	const franchiseId = LocationStore((state) => state.franchiseId);
	useEffect(() => {
		LocationStore.getState().initialize({ apiKey });
		WebsiteCoreStore.getState().initialize({ apiKey, config: configProp });
	}, [apiKey]);

	useEffect(() => {
		if (!franchiseId) return;
		console.log("franchiseId", franchiseId);
		MenuStore.getState().start(franchiseId);
		BrandingStore.getState().initialize();
	}, [franchiseId]);

	const selectedLocation = LocationStore((state) => state.selectedLocation);
	useEffect(() => {
		if (!selectedLocation) return;
		PaymentStore.getState().start(apiKey);
	}, [selectedLocation]);

	return (
		<>
			<Suspense>
				<TrackingWithSearchParams />
			</Suspense>
			<CookieConsent />
			{children}
		</>
	);
}
