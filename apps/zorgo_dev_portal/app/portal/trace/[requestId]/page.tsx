"use client";

import { use, useEffect, useMemo } from "react";
import { Search } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar } from "@/components/filter";
import { Timeline } from "@/components/timeline";
import { useEventStore } from "@/store/EventStore";
import { useFilterStore } from "@/store/FilterStore";
import type { Severity } from "@zorgo";

export default function TracePage({ params }: { params: Promise<{ requestId: string }> }) {
    const { requestId } = use(params);
    const values = useFilterStore((s) => s.values);

    const severity = values.severity?.split(",").filter(Boolean) as Severity[] | undefined;

    const { results, loading } = useEventStore();
    const initialize = useEventStore((s) => s.initialize);

    useEffect(() => {
        void initialize({
            requestId,
            severity: severity?.length ? severity : undefined,
            startDate: new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString(), // 30d lookback
            endDate:   new Date().toISOString(),
            page:      1,
            pageSize:  200,
        });
    }, [requestId, values.severity]); // eslint-disable-line react-hooks/exhaustive-deps

    // Reverse to chronological (ASC) — backend returns DESC
    const events = useMemo(() => {
        const rows = results?.rows ?? [];
        const search = values.search?.toLowerCase();
        const filtered = search ? rows.filter((e) => e.event_name.toLowerCase().includes(search)) : rows;
        return [...filtered].reverse();
    }, [results, values.search]);

    return (
        <Page>
            <PageHeader
                title={`Trace`}
                description={<span className="font-mono text-sm text-white/40">{requestId}</span>}
                icon={<Search className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={["severity", "search"]} />
            {loading ? (
                <p className="text-sm text-white/40">Loading…</p>
            ) : (
                <Timeline events={events} relative showSource />
            )}
        </Page>
    );
}
