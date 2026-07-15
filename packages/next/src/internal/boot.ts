"use client";
import {
	BrandingStore,
	CartStore,
	LocationStore,
	MenuStore,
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

/**
 * Idempotent, provider-less boot. First hook to mount triggers it; everyone
 * else awaits the same promise. Client-only — during SSR stores render their
 * initial (empty) state, which is the same behavior ZorgoProvider had.
 */
export function ensureZorgoStarted(): Promise<void> {
	if (typeof window === "undefined") return Promise.resolve();
	if (booted) return booted;

	booted = (async () => {
		// persisted stores skip auto-rehydration in browsers (SSR hydration
		// mismatch); restore them now that we're safely post-mount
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

// ponytail: menu cascade only — payments/promotions/recommendations follow the same shape when their hooks land
function wireCascades() {
	let startedFor: number | undefined;

	const startMenu = (franchiseId?: number) => {
		if (!franchiseId || franchiseId === startedFor) return;
		startedFor = franchiseId;
		MenuStore.getState().start({
			franchiseId,
			platform: Platforms.Website,
			visibilityMode: "runtime",
		});
	};

	startMenu(LocationStore.getState().franchiseId);
	LocationStore.subscribe((state) => startMenu(state.franchiseId));
}
