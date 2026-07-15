"use client";
import {
	LocationStore,
	MenuStore,
	WebsiteCoreStore,
	Platforms,
} from "@zorgo/universal";
import { registerTokenProvider } from "@zorgo/universal/utils/api";

let configuredToken: string | undefined;
let booted: Promise<void> | null = null;

/** Optional token override; defaults to NEXT_PUBLIC_ZORGO_TOKEN. Call before any hook mounts. */
export function configureZorgo(config: { token: string }) {
	configuredToken = config.token;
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
		const token = configuredToken ?? process.env.NEXT_PUBLIC_ZORGO_TOKEN;
		if (!token) {
			throw new Error(
				"Zorgo: missing token. Set NEXT_PUBLIC_ZORGO_TOKEN or call configureZorgo({ token }) before rendering.",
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
