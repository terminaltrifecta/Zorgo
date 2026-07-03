"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { WebsiteCoreStore } from "@zorgo/universal/store";
import { log } from "../log";
import { events } from "@zorgo/universal/log";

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
 * Wires up telemetry for website-core: session lifecycle, page views with
 * duration, and UTM/referrer capture. Called inside ZorgoProvider.
 *
 * All tracking is gated on cookie consent.
 */
export function useTracking() {
	const consentGiven = WebsiteCoreStore((s) => s.consentGiven);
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

		const referrer = typeof document !== "undefined" ? document.referrer || undefined : undefined;

		if (!sessionTrackedRef.current) {
			sessionTrackedRef.current = true;
			sessionEndedRef.current = false;
			log.info(events.website.session_started, {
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
				log.info(events.website.page_exited, {
					path: prevPathRef.current,
					duration_ms: Date.now() - pageEnteredAtRef.current,
				});
			}

			log.info(events.website.session_ended, {
				duration_ms: Date.now() - sessionStartRef.current,
				pages_visited: pagesVisitedRef.current,
			});
		};

		const onVisibilityChange = () => {
			if (document.visibilityState === "hidden") handleEnd();
		};

		window.addEventListener("beforeunload", handleEnd);
		document.addEventListener("visibilitychange", onVisibilityChange);

		return () => {
			window.removeEventListener("beforeunload", handleEnd);
			document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	}, [consentGiven]);

	useEffect(() => {
		if (!consentGiven || !sessionTrackedRef.current) return;

		if (prevPathRef.current && prevPathRef.current !== pathname) {
			log.info(events.website.page_exited, {
				path: prevPathRef.current,
				duration_ms: Date.now() - pageEnteredAtRef.current,
			});
		}

		if (prevPathRef.current !== pathname) {
			const isFirst = prevPathRef.current === null;
			log.info(events.website.page_viewed, {
				path: pathname,
				referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
				utm: isFirst ? utmRef.current : undefined,
			});
			if (!isFirst) pagesVisitedRef.current += 1;
		}

		prevPathRef.current = pathname;
		pageEnteredAtRef.current = Date.now();
	}, [pathname, consentGiven]);
}
