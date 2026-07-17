"use client";
import {
	BrandingStore,
	CartStore,
	LocationStore,
	MenuStore,
	PromotionStore,
	WebsiteCoreStore,
	Platforms,
	enableCartPersistence,
} from "@zorgo/universal";
import { registerTokenProvider } from "@zorgo/universal/utils/api";

let booted: Promise<void> | null = null;


async function fetchRouteToken(): Promise<string | undefined> {
	try {
		const res = await fetch("/api/zorgo-token");
		if (!res.ok) return undefined;
		const { token } = await res.json();
		return token as string | undefined;
	} catch {
		return undefined;
	}
}


export function ensureZorgoStarted(): Promise<void> {
	if (typeof window === "undefined") return Promise.resolve();
	if (booted) return booted;

	booted = (async () => {
		enableCartPersistence(); // persist cart for web orders so page change doesn't clear
		await Promise.all(
			[LocationStore, MenuStore, CartStore, BrandingStore].map((s) =>
				s.persist.rehydrate(),
			),
		);

		const token = await fetchRouteToken();
		if (!token) {
			throw new Error(
				"Zorgo: missing token. Ensure app/api/zorgo-token exists and ZORGO_SITE_SECRET is set.",
			);
		}

		registerTokenProvider(() =>
			Promise.resolve(WebsiteCoreStore.getState().token ?? token),
		);
		WebsiteCoreStore.getState().initialize({ token });
		wireCascades();
		await LocationStore.getState().initialize({ token });
	})();

	return booted;
}

function wireCascades() {
	let startedFor: number | undefined;


	const startFranchise = async (franchiseId?: number) => {

		// return if started or no franchise id
		if (!franchiseId || franchiseId === startedFor) return;
		startedFor = franchiseId;

		const locationId = LocationStore.getState().selectedLocation?.location_id;

		// fetch promos before starting menu
		await PromotionStore.getState()
			.getActivePromotions(franchiseId, locationId, Platforms.Website)
			.catch(console.error);

		// apply best promo
		CartStore.getState().checkBestPromo();

		// start menu
		MenuStore.getState().start({
			franchiseId,
			platform: Platforms.Website,
			visibilityMode: "runtime",
		});
	};

	void startFranchise(LocationStore.getState().franchiseId);
	LocationStore.subscribe((state) => void startFranchise(state.franchiseId));
}
