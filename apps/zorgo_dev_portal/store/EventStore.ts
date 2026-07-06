"use client";

import { create } from "zustand";
import type { EventRow, Severity } from "@zorgo";
import type { Source } from "@zorgo";
import type { PagedResult } from "@zorgo/universal/schemas";
import { apiFetch } from "@zorgo/universal/utils/api";

export type EventQuery = {
    deviceId?:    number;
    franchiseId?: number;
    startDate:    string;
    endDate:      string;
    severity?:    Severity[];
    source?:      Source[];
    service?:     string[];
    eventName?:   string;
    requestId?:   string;
    page:         number;
    pageSize:     number;
};

type EventState = {
    results: PagedResult<EventRow> | null;
    loading: boolean;
    error:   string | null;
    initialize: (query: EventQuery) => Promise<void>;
};

export const useEventStore = create<EventState>((set) => ({
    results: null,
    loading: false,
    error:   null,

    initialize: async (query) => {
        set({ loading: true, error: null });
        try {
            const res  = await apiFetch("/events/query", { method: "POST", body: JSON.stringify(query) });
            const data = await res.json() as PagedResult<EventRow>;
            if (!res.ok) {
                set({ loading: false, error: (data as { error?: string }).error ?? `HTTP ${res.status}` });
                return;
            }
            set({ results: data, loading: false });
        } catch (err) {
            set({ loading: false, error: err instanceof Error ? err.message : "Network error" });
        }
    },
}));
