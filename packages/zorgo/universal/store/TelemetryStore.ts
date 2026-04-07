"use client";

import { create } from "zustand";
import { useEffect, useCallback } from "react";
import type {
	MetricId,
	MetricResponse,
	InteractionsMetricRequest,
} from "../schemas";
import { MetricResponseSchema } from "../schemas";
import { API_BASE_URL } from "../constants";
import { getAuthHeaders } from "../utils/misc";

export type MetricRequestParams = Omit<
	InteractionsMetricRequest,
	"windowWidth"
> & { windowWidth?: number };

export function cacheKey(params: MetricRequestParams): string {
	return `${params.metricId}:${JSON.stringify([
		params.franchiseId,
		params.locationId ?? [],
		params.deviceId ?? null,
		params.bucketStart ?? null,
		params.syncCommandFamily ?? null,
		params.periodicCheckKey ?? null,
		params.startDate,
		params.endDate,
		params.groupSize,
		params.comparison,
		params.timezone,
		params.page,
		params.pageSize,
	])}`;
}

interface TelemetryState {
	cache: Record<string, MetricResponse>;
	loading: Record<string, boolean>;
	errors: Record<string, string>;

	load: (params: MetricRequestParams) => Promise<MetricResponse | null>;
	invalidate: (metricId?: MetricId) => void;
}

const pending = new Map<string, Promise<MetricResponse | null>>();

export const useTelemetryStore = create<TelemetryState>((set, get) => ({
	cache: {},
	loading: {},
	errors: {},

	load: (params) => {
		const key = cacheKey(params);

		const cached = get().cache[key];
		if (cached) return Promise.resolve(cached);

		const inflight = pending.get(key);
		if (inflight) return inflight;

		const promise = (async (): Promise<MetricResponse | null> => {
			set((s) => ({ loading: { ...s.loading, [key]: true } }));

			try {
				const authHeaders = await getAuthHeaders();
				const res = await fetch(`${API_BASE_URL}/metrics`, {
					method: "POST",
					headers: authHeaders,
					body: JSON.stringify({
						request: {
							metricId: params.metricId,
							franchiseId: params.franchiseId,
							locationId: params.locationId,
							deviceId: params.deviceId,
							bucketStart: params.bucketStart,
							syncCommandFamily: params.syncCommandFamily,
							periodicCheckKey: params.periodicCheckKey,
							startDate: params.startDate,
							endDate: params.endDate,
							groupSize: params.groupSize,
							comparison: params.comparison ?? "none",
							timezone: params.timezone ?? "UTC",
							page: params.page,
							pageSize: params.pageSize,
						},
						windowWidth: params.windowWidth ?? 1920,
						groupSize: params.groupSize,
					}),
				});

				const raw = await res.json();

				if (!res.ok) {
					const msg =
						raw?.error ??
						raw?.details?.formErrors?.[0] ??
						`HTTP ${res.status}`;
					set((s) => ({
						loading: { ...s.loading, [key]: false },
						errors: { ...s.errors, [key]: msg },
					}));
					return null;
				}

				const parsed = MetricResponseSchema.safeParse(raw);
				if (!parsed.success) {
					set((s) => ({
						loading: { ...s.loading, [key]: false },
						errors: { ...s.errors, [key]: "Invalid response shape" },
					}));
					return null;
				}

				const { [key]: _, ...remainingErrors } = get().errors;
				set({
					cache: { ...get().cache, [key]: parsed.data },
					loading: { ...get().loading, [key]: false },
					errors: remainingErrors,
				});
				return parsed.data;
			} catch (err) {
				const msg =
					err instanceof Error ? err.message : "Network error";
				set((s) => ({
					loading: { ...s.loading, [key]: false },
					errors: { ...s.errors, [key]: msg },
				}));
				return null;
			} finally {
				pending.delete(key);
			}
		})();

		pending.set(key, promise);
		return promise;
	},

	invalidate: (metricId) => {
		if (!metricId) {
			set({ cache: {}, errors: {} });
			return;
		}
		const prefix = metricId + ":";
		set((s) => {
			const cache: Record<string, MetricResponse> = {};
			const errors: Record<string, string> = {};
			for (const [k, v] of Object.entries(s.cache))
				if (!k.startsWith(prefix)) cache[k] = v;
			for (const [k, v] of Object.entries(s.errors))
				if (!k.startsWith(prefix)) errors[k] = v;
			return { cache, errors };
		});
	},
}));

export function useMetric(params: MetricRequestParams | null) {
	const key = params ? cacheKey(params) : null;
	const load = useTelemetryStore((s) => s.load);

	const slice = useTelemetryStore(
		useCallback(
			(s: TelemetryState) => ({
				data: key ? s.cache[key] as MetricResponse | undefined : undefined,
				loading: key ? !!s.loading[key] : false,
				error: key ? s.errors[key] as string | undefined : undefined,
			}),
			[key],
		),
	);

	useEffect(() => {
		if (params) load(params);
	}, [key]); // eslint-disable-line react-hooks/exhaustive-deps

	return slice;
}
