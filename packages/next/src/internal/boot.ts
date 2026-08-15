"use client";
import {
	BrandingStore,
	CartStore,
	LocationStore,
	MenuStore,
	PaymentStore,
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

		// Register the token provider BEFORE any await. Analytics (page_viewed)
		// fires on mount and calls apiFetch synchronously; if the provider isn't
		// registered yet, getToken() throws "apiFetch called before
		// registerTokenProvider". The provider prefers a live store token and
		// otherwise awaits the boot token, so an early event just waits for the
		// fetch instead of racing it. Everything above the first await runs in the
		// same tick ensureZorgoStarted() is called, so it's in place immediately.
		let resolveBootToken!: (t: string | null) => void;
		const bootToken = new Promise<string | null>((r) => (resolveBootToken = r));
		registerTokenProvider(
			async () => WebsiteCoreStore.getState().token ?? (await bootToken),
		);

		await Promise.all(
			[LocationStore, MenuStore, CartStore, BrandingStore].map((s) =>
				s.persist.rehydrate(),
			),
		);

		// After rehydrate, so a cart persisted before this line still lands on the
		// website method. The store defaults to kiosk (method_id 1), which zeroes
		// the customer service fee and bills Zorgo the kiosk flat fee.
		CartStore.setState((state) => ({
			workingOrder: { ...state.workingOrder, method_id: 2, type_id: 2 },
		}));

		const token = await fetchRouteToken();
		resolveBootToken(token ?? null);
		if (!token) {
			throw new Error(
				"Zorgo: missing token. Ensure app/api/zorgo-token exists and ZORGO_SITE_SECRET is set.",
			);
		}

		WebsiteCoreStore.getState().initialize({ token });
		wireCascades();
		await LocationStore.getState().initialize({ token });
	})();

	return booted;
}

function wireCascades() {
	// stripe only needs loading once per account
	const startStripe = (accountId?: string) => {
		if (accountId) void PaymentStore.getState().start();
	};

	// promos filter by location client-side, so they must refresh on franchise
	// OR location change, not just franchise.
	const refreshPromos = async (locationId?: number) => {
		const franchiseId = LocationStore.getState().franchiseId;
		if (!franchiseId) return;
		await PromotionStore.getState()
			.getActivePromotions(franchiseId, locationId, Platforms.Website)
			.catch(console.error);
		CartStore.getState().checkBestPromo();
	};

	const startFranchise = async (franchiseId?: number) => {
		if (!franchiseId) return;

		// fetch promos + apply best promo before starting menu
		await refreshPromos(LocationStore.getState().selectedLocation?.location_id);

		MenuStore.getState().start({
			franchiseId,
			platform: Platforms.Website,
			visibilityMode: "runtime",
		});
	};

	// selector subscriptions fire only when their slice changes; fireImmediately
	// covers the current state, so no eager calls or manual dedup guards needed.
	const opts = { fireImmediately: true } as const;
	LocationStore.subscribe((s) => s.franchiseId, startFranchise, opts);

	// sync stripe account with selected location
	LocationStore.subscribe(
		(s) => s.selectedLocation?.stripe_account_id,
		startStripe,
		opts,
	);

	// sync cart location + refresh location-scoped promos when the location changes
	LocationStore.subscribe(
		(s) => s.selectedLocation?.location_id,
		(locationId, prev) => {
			if (locationId) CartStore.getState().setLocationId(locationId);
			// franchise sub already fetched promos for the boot location; only
			// refetch on an actual location change (prev !== next).
			if (locationId !== prev) void refreshPromos(locationId);
		},
		opts,
	);
}
