"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import { LocationStore, LogStore, WebsiteCoreStore } from "@zorgo/universal/store";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
import { Platforms } from "@zorgo/universal/interfaces";

function generateSessionId(): string {
	return `ses_${uuidv4()}`;
}

function getOrCreateSessionId(): string {
	if (typeof sessionStorage === "undefined") return generateSessionId();
	const key = "zorgo_session_id";
	let id = sessionStorage.getItem(key);
	if (!id) {
		id = generateSessionId();
		sessionStorage.setItem(key, id);
	}
	return id;
}

function parseUtmParams(search: string | null) {
	if (!search) return undefined;
	const params = new URLSearchParams(search);
	const source = params.get("utm_source") || undefined;
	const medium = params.get("utm_medium") || undefined;
	const campaign = params.get("utm_campaign") || undefined;
	if (!source && !medium && !campaign) return undefined;
	return { source, medium, campaign };
}

/**
 * Performs a final queue flush using fetch with keepalive: true so it
 * survives page close. Constructs the Supabase REST URL manually.
 */
function flushWithKeepalive() {
	const { trackingQueue } = LogStore.getState();
	if (trackingQueue.length === 0) return;

	const batch = [...trackingQueue];
	LogStore.setState({ trackingQueue: [] });

	try {
		// This unload path stays on raw fetch because we need keepalive: true.
		fetch(`${SUPABASE_URL}/rest/v1/interactions`, {
			method: "POST",
			keepalive: true,
			headers: {
				"Content-Type": "application/json",
				apikey: SUPABASE_ANON_KEY,
				Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
			},
			body: JSON.stringify(batch),
		});
	} catch {
		LogStore.setState((state) => ({
			trackingQueue: [...batch, ...state.trackingQueue],
		}));
	}
}

/**
 * Wires up telemetry for website-core: session lifecycle, page views with
 * duration, UTM/referrer capture, and queue management. Called inside
 * ZorgoProvider -- consuming sites get tracking for free.
 *
 * All tracking is gated on cookie consent.
 */
export function useTracking() {
	const consentGiven = WebsiteCoreStore((s) => s.consentGiven);
	const anonymousId = WebsiteCoreStore((s) => s.anonymousId);
	const config = WebsiteCoreStore((s) => s.config);
	const locationStoreFranchiseId = LocationStore((s) => s.franchiseId);
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const prevPathRef = useRef<string | null>(null);
	const pageEnteredAtRef = useRef<number>(Date.now());
	const sessionStartRef = useRef<number>(Date.now());
	const pagesVisitedRef = useRef(0);
	const sessionTrackedRef = useRef(false);
	const sessionEndedRef = useRef(false);
	const utmRef = useRef(parseUtmParams(searchParams?.toString() ?? null));

	useEffect(() => {
		if (!consentGiven) {
			sessionTrackedRef.current = false;
			return;
		}

		const sessionId = getOrCreateSessionId();
		const referrer =
			typeof document !== "undefined" ? document.referrer || undefined : undefined;

		const franchiseId = config.franchiseId ?? locationStoreFranchiseId;
		LogStore.getState().setSignature({
			project_id: Platforms.Website,
			anonymous_id: anonymousId || undefined,
			session_id: sessionId,
			franchise_id: franchiseId ? String(franchiseId) : undefined,
			location_id: config.locationId,
		});

		LogStore.getState().setMetadata({
			user_agent:
				typeof navigator !== "undefined" ? navigator.userAgent : undefined,
			referrer,
		});

		const cleanup = LogStore.getState().initialize();

		if (!sessionTrackedRef.current) {
			sessionTrackedRef.current = true;
			sessionEndedRef.current = false;
			LogStore.getState().track("session_start", {
				landing_page: pathname,
				referrer,
				utm: utmRef.current,
			});
			pagesVisitedRef.current = 1;
			sessionStartRef.current = Date.now();
		}

		const handleEnd = () => {
			if (sessionEndedRef.current) return;
			sessionEndedRef.current = true;

			if (prevPathRef.current) {
				LogStore.getState().track("page_exit", {
					path: prevPathRef.current,
					duration_ms: Date.now() - pageEnteredAtRef.current,
				});
			}

			LogStore.getState().track("session_end", {
				duration_ms: Date.now() - sessionStartRef.current,
				pages_visited: pagesVisitedRef.current,
			});

			flushWithKeepalive();
		};

		const onVisibilityChange = () => {
			if (document.visibilityState === "hidden") handleEnd();
		};

		window.addEventListener("beforeunload", handleEnd);
		document.addEventListener("visibilitychange", onVisibilityChange);

		return () => {
			window.removeEventListener("beforeunload", handleEnd);
			document.removeEventListener("visibilitychange", onVisibilityChange);
			cleanup();
		};
	}, [consentGiven, anonymousId, locationStoreFranchiseId]);

	// Track page navigations
	useEffect(() => {
		if (!consentGiven || !sessionTrackedRef.current) return;

		if (prevPathRef.current && prevPathRef.current !== pathname) {
			LogStore.getState().track("page_exit", {
				path: prevPathRef.current,
				duration_ms: Date.now() - pageEnteredAtRef.current,
			});
		}

		if (prevPathRef.current !== pathname) {
			const isFirst = prevPathRef.current === null;
			LogStore.getState().track("page_view", {
				path: pathname,
				referrer:
					typeof document !== "undefined" ? document.referrer || undefined : undefined,
				utm: isFirst ? utmRef.current : undefined,
			});
			if (!isFirst) {
				pagesVisitedRef.current += 1;
			}
		}

		prevPathRef.current = pathname;
		pageEnteredAtRef.current = Date.now();
	}, [pathname, consentGiven]);
}
