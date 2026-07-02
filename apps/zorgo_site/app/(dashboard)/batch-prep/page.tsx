"use client";

import { useEffect, useMemo, useState } from "react";
import {
    openAddComponentModal,
    openComponentStockModal,
} from "@/components/ModalMounter";
import {
    InventoryStore,
    LocationStore,
    fetchTrackedComponentIds,
} from "@zorgo/universal";
import { Button } from "@headlessui/react";
import { CookingPot, Plus } from "lucide-react";
import { StockCard } from "@/components/inventory/StockCard";
import { StockStatusSections } from "@/components/inventory/StockStatusSections";
import { groupByStockStatus } from "@/components/inventory/stockStatusGroups";

function isValidLocation(
    location: { location_id: number; name?: string } | null | undefined,
): location is { location_id: number; name: string } {
    return location != null && location.location_id > 0;
}

function PageShell({ children }: { children: React.ReactNode }) {
    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            {children}
        </div>
    );
}

export default function BatchPrepPage() {
    const components = InventoryStore((state) => state.components);
    const componentsLoaded = InventoryStore((state) => state.componentsLoaded);
    const selectedLocation = LocationStore((s) => s.selectedLocation);
    const forecast = InventoryStore((s) => s.forecast);
    const analytics = InventoryStore((s) => s.analytics);
    const componentListVersion = InventoryStore((s) => s.componentListVersion);

    const [trackedIds, setTrackedIds] = useState<Set<number>>(new Set());

    useEffect(() => {
        if (!isValidLocation(selectedLocation)) {
            setTrackedIds(new Set());
            return;
        }
        let cancelled = false;
        (async () => {
            const ids = await fetchTrackedComponentIds(
                selectedLocation.location_id,
            );
            if (!cancelled) setTrackedIds(ids);
        })();
        return () => {
            cancelled = true;
        };
    }, [selectedLocation?.location_id, componentListVersion]);

    useEffect(() => {
        if (!isValidLocation(selectedLocation)) return;
        void InventoryStore.getState().fetchForecast(
            selectedLocation.location_id,
        );
        void InventoryStore.getState().fetchAnalytics(
            selectedLocation.location_id,
        );
    }, [selectedLocation?.location_id]);

    const lowConfidenceByRef = useMemo(() => {
        const set = new Set<number>();
        for (const c of analytics?.confidence ?? []) {
            if (c.referenceType !== "component") continue;
            if (c.score != null && c.score < 0.5 && c.correctionCount >= 3) {
                set.add(c.referenceId);
            }
        }
        return set;
    }, [analytics]);

    const forecastByName = useMemo(() => {
        const map = new Map<string, (typeof forecast)[number]>();
        for (const f of forecast) {
            if (f.referenceType === "component") map.set(f.name, f);
        }
        return map;
    }, [forecast]);

    const batchComponents = useMemo(
        () =>
            components.filter(
                (c) => c.prep_ahead !== false && trackedIds.has(c.id),
            ),
        [components, trackedIds],
    );

    const statusSections = useMemo(
        () =>
            groupByStockStatus(batchComponents, (component) =>
                forecastByName.get(component.name),
            ),
        [batchComponents, forecastByName],
    );

    if (!isValidLocation(selectedLocation)) {
        return (
            <PageShell>
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <CookingPot className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Batch Prep
                    </div>
                    <div className="text-white/60">
                        Select a location to manage batch prep stock.
                    </div>
                </div>
            </PageShell>
        );
    }

    if (!componentsLoaded) {
        return (
            <PageShell>
                <p className="text-white/60">Loading...</p>
            </PageShell>
        );
    }

    return (
        <PageShell>
            <div className="flex justify-between flex-col lg:flex-row gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <CookingPot className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Batch Prep
                    </div>
                    <div className="text-white/60">
                        Track prep-ahead component batches at{" "}
                        {selectedLocation.name}. Runout timing is estimated from
                        recent order history.
                    </div>
                </div>

                <Button
                    onClick={() =>
                        openAddComponentModal({ prepAheadOnly: true })
                    }
                    className="flex justify-center items-center gap-2 self-start rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                >
                    <Plus strokeWidth={3} className="h-5 w-5" />
                    <div>Track batch</div>
                </Button>
            </div>

            {batchComponents.length === 0 ? (
                <div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5 text-white/60">
                    No batch prep tracked at {selectedLocation.name} yet. Use
                    &quot;Track batch&quot; to start tracking prep-ahead
                    components.
                </div>
            ) : (
                <StockStatusSections
                    sections={statusSections}
                    renderCard={(component) => {
                        const f = forecastByName.get(component.name);
                        return (
                            <StockCard
                                key={component.id}
                                name={component.name}
                                forecast={f}
                                lowConfidence={
                                    f
                                        ? lowConfidenceByRef.has(f.referenceId)
                                        : false
                                }
                                onOpen={() =>
                                    openComponentStockModal(component)
                                }
                            />
                        );
                    }}
                />
            )}
        </PageShell>
    );
}
