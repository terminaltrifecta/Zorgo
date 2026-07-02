"use client";

import { create } from "zustand";
import { useEffect, useCallback } from "react";
import type { EventRow } from "@zorgo";
import type { PagedResult } from "@zorgo/universal/schemas";
import { apiFetch } from "@zorgo/universal/utils/api";

export type EventParams = {
	deviceId?: string;
	franchiseId?: string;
	startDate: string;
	endDate: string;
	severity?: string[];
	source?: string[];
	eventName?: string;
	requestId?: string;
	page: number;
	pageSize: number;
};

type EventResult = PagedResult<EventRow>;

type EventState = {
	cache: Record<string, EventResult>;
	loading: Record<string, boolean>;
	errors: Record<string, string>;
	load: (params: EventParams) => Promise<EventResult | null>;
};

function cacheKey(params: EventParams): string {
	return JSON.stringify(params);
}

const pending = new Map<string, Promise<EventResult | null>>();

export const useEventStore = create<EventState>((set, get) => ({
	cache: {},
	loading: {},
	errors: {},

	load: (params) => {
		const key = cacheKey(params);

		const cached = get().cache[key];
		if (cached) return Promise.resolve(cached);

		const inflight = pending.get(key);
		if (inflight) return inflight;

		const promise = (async (): Promise<EventResult | null> => {
			set((s) => ({ loading: { ...s.loading, [key]: true } }));

			try {
				const qs = new URLSearchParams({
					startDate: params.startDate,
					endDate:   params.endDate,
					page:      String(params.page),
					pageSize:  String(params.pageSize),
					...(params.deviceId    && { deviceId:    params.deviceId    }),
					...(params.franchiseId && { franchiseId: params.franchiseId }),
					...(params.severity?.length && { severity: params.severity.join(",") }),
					...(params.source?.length   && { source:   params.source.join(",")   }),
					...(params.eventName && { eventName: params.eventName }),
					...(params.requestId && { requestId: params.requestId }),
				});

				const res = await apiFetch(`/events?${qs}`);
				const raw = await res.json() as EventResult;

				if (!res.ok) {
					const msg = (raw as unknown as { error?: string }).error ?? `HTTP ${res.status}`;
					set((s) => ({ loading: { ...s.loading, [key]: false }, errors: { ...s.errors, [key]: msg } }));
					return null;
				}

				set((s) => ({
					cache:   { ...s.cache,   [key]: raw },
					loading: { ...s.loading, [key]: false },
				}));
				return raw;
			} catch (err) {
				const msg = err instanceof Error ? err.message : "Network error";
				set((s) => ({ loading: { ...s.loading, [key]: false }, errors: { ...s.errors, [key]: msg } }));
				return null;
			} finally {
				pending.delete(key);
			}
		})();

		pending.set(key, promise);
		return promise;
	},
}));

export function useEvents(params: EventParams | null) {
	const key = params ? cacheKey(params) : null;
	const load = useEventStore((s) => s.load);

	const slice = useEventStore(
		useCallback(
			(s: EventState) => ({
				data:    key ? s.cache[key]  as EventResult | undefined : undefined,
				loading: key ? !!s.loading[key]                         : false,
				error:   key ? s.errors[key] as string | undefined      : undefined,
			}),
			[key],
		),
	);

	useEffect(() => {
		if (params) load(params);
	}, [key]); // eslint-disable-line react-hooks/exhaustive-deps

	return slice;
}
