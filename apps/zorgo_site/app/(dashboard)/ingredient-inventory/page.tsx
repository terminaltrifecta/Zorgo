"use client";

import { useEffect, useMemo, useState } from "react";
import {
    LocationStore,
    InventoryStore,
    fetchLocationIngredients,
} from "@zorgo";
import type { FranchiseIngredient } from "@zorgo/universal/interfaces";
import {
    openIngredientModal,
    openAddIngredientModal,
} from "@/components/ModalMounter";
import { Button } from "@headlessui/react";
import { Plus, ShelvingUnit } from "lucide-react";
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

export default function IngredientInventoryPage() {
    const franchiseId = LocationStore((s) => s.franchiseId);
    const selectedLocation = LocationStore((s) => s.selectedLocation);
    const forecast = InventoryStore((s) => s.forecast);
    const analytics = InventoryStore((s) => s.analytics);
    const ingredientListVersion = InventoryStore(
        (s) => s.ingredientListVersion,
    );

    const [ingredients, setIngredients] = useState<FranchiseIngredient[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!franchiseId || !isValidLocation(selectedLocation)) {
            setIngredients([]);
            setLoading(false);
            return;
        }
        let cancelled = false;
        (async () => {
            setLoading(true);
            const rows = await fetchLocationIngredients({
                franchiseId,
                locationId: selectedLocation.location_id,
            });
            if (!cancelled) {
                setIngredients(rows);
                setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [franchiseId, selectedLocation?.location_id, ingredientListVersion]);

    useEffect(() => {
        if (!isValidLocation(selectedLocation)) return;
        void InventoryStore.getState().fetchForecast(
            selectedLocation.location_id,
        );
        void InventoryStore.getState().fetchAnalytics(
            selectedLocation.location_id,
        );
    }, [selectedLocation?.location_id]);

    const ingredientForecasts = useMemo(
        () => forecast.filter((f) => f.referenceType === "ingredient"),
        [forecast],
    );
    const forecastByName = useMemo(
        () => new Map(ingredientForecasts.map((f) => [f.name, f])),
        [ingredientForecasts],
    );
    const lowConfidenceByRef = useMemo(() => {
        const set = new Set<number>();
        for (const c of analytics?.confidence ?? []) {
            if (c.referenceType !== "ingredient") continue;
            if (c.score != null && c.score < 0.5 && c.correctionCount >= 3) {
                set.add(c.referenceId);
            }
        }
        return set;
    }, [analytics]);

    const statusSections = useMemo(
        () =>
            groupByStockStatus(ingredients, (ing) =>
                forecastByName.get(ing.name),
            ),
        [ingredients, forecastByName],
    );

    if (!isValidLocation(selectedLocation)) {
        return (
            <PageShell>
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <ShelvingUnit className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Ingredient Inventory
                    </div>
                    <div className="text-white/60">
                        Select a location to manage ingredient stock.
                    </div>
                </div>
            </PageShell>
        );
    }

    if (loading) {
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
                        <ShelvingUnit className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Ingredient Inventory
                    </div>
                    <div className="text-white/60">
                        Link ingredients from the Zorgo catalog to track raw
                        stock at {selectedLocation.name}. Runout timing is
                        estimated from recent order history.
                    </div>
                </div>

                <Button
                    onClick={() => openAddIngredientModal()}
                    className="flex justify-center items-center gap-2 self-start rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                >
                    <Plus strokeWidth={3} className="h-5 w-5" />
                    <div>Link ingredient</div>
                </Button>
            </div>

            {ingredients.length === 0 ? (
                <div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5 text-white/60">
                    No ingredients tracked at {selectedLocation.name} yet. Use
                    &quot;Link ingredient&quot; to pick from the catalog.
                </div>
            ) : (
                <StockStatusSections
                    sections={statusSections}
                    renderCard={(ing) => {
                        const f = forecastByName.get(ing.name);
                        return (
                            <StockCard
                                key={ing.id}
                                name={ing.name}
                                forecast={f}
                                lowConfidence={
                                    f
                                        ? lowConfidenceByRef.has(f.referenceId)
                                        : false
                                }
                                onOpen={() =>
                                    openIngredientModal(ing.id, ing.name)
                                }
                            />
                        );
                    }}
                />
            )}
        </PageShell>
    );
}
