"use client";

import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { isSessionChromeRoute, pageCapability } from "@/utils/access";

/**
 * `"pending"` only ever comes back for a dual-audience route, and only until the session
 * resolves. Callers render neither chrome while it holds — swapping a marketing navbar
 * for a sidebar a tick later is a visible flash, and wrapping children in a sidebar after
 * they have mounted remounts them, costing the page its fetch.
 */
export type Chrome = "marketing" | "dashboard" | "pending";

/**
 * Which chrome a route wears. Capability-gated routes are dashboard pages by definition;
 * marketing routes are marketing for everyone. Between them sit the routes that serve
 * both audiences, where the answer is the caller's session rather than the path.
 */
export function useChrome(pathname: string): Chrome {
	// `isInitialized` flips optimistically the moment the listener is attached, so it
	// says "someone is asking", not "the answer is in". `loading` is what clears when
	// getSession returns; before either has moved we have not started looking.
	const sessionResolved = AuthStore((state) => state.isInitialized && !state.loading);
	const signedIn = AuthStore((state) => state.user != null);

	const chrome: Chrome =
		pageCapability(pathname) !== null
			? "dashboard"
			: !isSessionChromeRoute(pathname)
				? "marketing"
				: !sessionResolved
					? "pending"
					: signedIn
						? "dashboard"
						: "marketing";

	// TEMPORARY — Phase 0 diagnosis. Delete with the rest of the `[order-page]` logging.
	if (isSessionChromeRoute(pathname))
		console.log("[order-page] chrome", { pathname, chrome, sessionResolved, signedIn });

	return chrome;
}
