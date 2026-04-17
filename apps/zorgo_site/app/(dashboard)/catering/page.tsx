"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import { UtensilsCrossed } from "lucide-react";
import { AuthStore, LocationStore } from "@zorgo";
import CateringSettingsStore from "@/stores/slices/CateringSettingsStore";
import type {
    BulkDiscountRow,
    CateringConfigRow,
    DeliveryConfigRow,
} from "@/stores/slices/CateringSettingsStore";
import { CateringConfigSection } from "./components/CateringConfigSection";
import { DeliveryConfigSection } from "./components/DeliveryConfigSection";
import { BulkDiscountConfigSection } from "./components/BulkDiscountConfigSection";
import {
    approximateHeadcountAnchors,
    parseDollarsInputToCents,
    sampleCurve,
    solveMidpointAndSteepness,
    formatCentsAsDollars,
} from "@/lib/catering/logisticBulkDiscount";

type FormSnapshot = {
    noticeHours: string;
    minPeople: string;
    minPriceDollars: string;
    doesDeliver: boolean;
    deliveryFeeDollars: string;
    maxRadiusMiles: string;
    perMileDollars: string;
    bulkEnabled: boolean;
    maxPctOff: string;
    nStart: string;
    nEnd: string;
    previewBaseDollars: string;
};

function formatPriceCents(cents: number): string {
    const neg = cents < 0;
    const v = Math.abs(Math.round(cents));
    const d = Math.floor(v / 100);
    const c = v % 100;
    return `${neg ? "-" : ""}$${d}.${c.toString().padStart(2, "0")}`;
}

function centsToDollarsInput(cents: number | null): string {
    if (cents === null || cents === undefined) return "";
    return formatCentsAsDollars(cents);
}

function parseOptionalInt(raw: string): number | null {
    const t = raw.trim();
    if (t === "") return null;
    const n = parseInt(t, 10);
    return Number.isFinite(n) ? n : null;
}

function parseRequiredPositiveInt(raw: string): number | null {
    const n = parseOptionalInt(raw);
    if (n === null || n < 1) return null;
    return n;
}

export default function CateringSettingsPage() {
    const user = AuthStore((s) => s.user);
    const signInWithGoogle = AuthStore((s) => s.signInWithGoogle);
    const franchiseId = LocationStore((s) => s.franchiseId);
    const franchise = LocationStore(
        (s) =>
            s.franchises.find((f) => f.franchise_id === s.franchiseId) ?? null,
    );
    const getFranchises = LocationStore((s) => s.getFranchises);
    const bulkRowExists = CateringSettingsStore((s) => s.bulkRowExists);

    const [loadError, setLoadError] = useState<string | null>(null);

    const [noticeHours, setNoticeHours] = useState("48");
    const [minPeople, setMinPeople] = useState("");
    const [minPriceDollars, setMinPriceDollars] = useState("");

    const [doesDeliver, setDoesDeliver] = useState(false);
    const [deliveryFeeDollars, setDeliveryFeeDollars] = useState("");
    const [maxRadiusMiles, setMaxRadiusMiles] = useState("");
    const [perMileDollars, setPerMileDollars] = useState("");

    const [bulkEnabled, setBulkEnabled] = useState(false);
    const [maxPctOff, setMaxPctOff] = useState("25");
    const [nStart, setNStart] = useState("20");
    const [nEnd, setNEnd] = useState("80");
    const [previewBaseDollars, setPreviewBaseDollars] = useState("25.00");

    const [initialSnap, setInitialSnap] = useState<FormSnapshot | null>(null);

    const [savingCatering, setSavingCatering] = useState(false);
    const [savingDelivery, setSavingDelivery] = useState(false);
    const [savingBulk, setSavingBulk] = useState(false);
    const [saveMessage, setSaveMessage] = useState<string | null>(null);

    const cateringSnap = useMemo(
        () => ({
            noticeHours,
            minPeople,
            minPriceDollars,
        }),
        [noticeHours, minPeople, minPriceDollars],
    );

    const deliverySnap = useMemo(
        () => ({
            doesDeliver,
            deliveryFeeDollars,
            maxRadiusMiles,
            perMileDollars,
        }),
        [doesDeliver, deliveryFeeDollars, maxRadiusMiles, perMileDollars],
    );

    const bulkSnap = useMemo(
        () => ({
            bulkEnabled,
            maxPctOff,
            nStart,
            nEnd,
        }),
        [bulkEnabled, maxPctOff, nStart, nEnd],
    );

    const cateringDirty =
        initialSnap !== null &&
        (cateringSnap.noticeHours !== initialSnap.noticeHours ||
            cateringSnap.minPeople !== initialSnap.minPeople ||
            cateringSnap.minPriceDollars !== initialSnap.minPriceDollars);

    const deliveryDirty =
        initialSnap !== null &&
        (deliverySnap.doesDeliver !== initialSnap.doesDeliver ||
            deliverySnap.deliveryFeeDollars !== initialSnap.deliveryFeeDollars ||
            deliverySnap.maxRadiusMiles !== initialSnap.maxRadiusMiles ||
            deliverySnap.perMileDollars !== initialSnap.perMileDollars);

    const bulkDirty =
        initialSnap !== null &&
        (bulkSnap.bulkEnabled !== initialSnap.bulkEnabled ||
            bulkSnap.maxPctOff !== initialSnap.maxPctOff ||
            bulkSnap.nStart !== initialSnap.nStart ||
            bulkSnap.nEnd !== initialSnap.nEnd);

    const loadAll = useCallback(async () => {
        if (!franchiseId) return;
        setLoadError(null);
        const res = await CateringSettingsStore.getState().loadAll(franchiseId);
        if (!res.ok) {
            setLoadError(res.error);
            return;
        }

        const cat = res.data.catering;
        const del = res.data.delivery;
        const bulk = res.data.bulk;

        let nextNotice = "48";
        let nextMinPeople = "";
        let nextMinPrice = "";

        if (cat) {
            const row = cat as CateringConfigRow;
            nextNotice = String(row.minimum_notice_hours ?? 48);
            nextMinPeople =
                row.minimum_people_required != null
                    ? String(row.minimum_people_required)
                    : "";
            nextMinPrice = centsToDollarsInput(row.minimum_price);
        }

        let nextDeliver = false;
        let nextFee = "";
        let nextRadius = "";
        let nextPerMile = "";

        if (del) {
            const row = del as DeliveryConfigRow;
            nextDeliver = !!row.does_deliver;
            nextFee = centsToDollarsInput(row.delivery_fee ?? null);
            nextRadius =
                row.max_delivery_radius_miles != null
                    ? String(row.max_delivery_radius_miles)
                    : "";
            nextPerMile = centsToDollarsInput(row.dollars_per_mile ?? null);
        }

        let nextBulkOn = false;
        let nextMaxPct = "25";
        let nextNStart = "20";
        let nextNEnd = "80";

        if (bulk) {
            nextBulkOn = true;
            const row = bulk as BulkDiscountRow;
            const percentOff = Number(row.maximum_percent_off);
            const r = Number(row.steepness);
            const t = Number(row.midpoint);
            if (percentOff > 0 && percentOff < 1 && r > 0 && Number.isFinite(t)) {
                const floorM = 1 - percentOff;
                nextMaxPct = String(
                    Math.min(99, Math.max(1, Math.round(percentOff * 100))),
                );
                const anchors = approximateHeadcountAnchors({
                    m: floorM,
                    r,
                    t,
                });
                if (anchors) {
                    nextNStart = String(anchors.nStart);
                    nextNEnd = String(anchors.nEnd);
                }
            }
        }

        const nextPreview = "25.00";

        setNoticeHours(nextNotice);
        setMinPeople(nextMinPeople);
        setMinPriceDollars(nextMinPrice);

        setDoesDeliver(nextDeliver);
        setDeliveryFeeDollars(nextFee);
        setMaxRadiusMiles(nextRadius);
        setPerMileDollars(nextPerMile);

        setBulkEnabled(nextBulkOn);
        setMaxPctOff(nextMaxPct);
        setNStart(nextNStart);
        setNEnd(nextNEnd);
        setPreviewBaseDollars(nextPreview);

        setInitialSnap({
            noticeHours: nextNotice,
            minPeople: nextMinPeople,
            minPriceDollars: nextMinPrice,
            doesDeliver: nextDeliver,
            deliveryFeeDollars: nextFee,
            maxRadiusMiles: nextRadius,
            perMileDollars: nextPerMile,
            bulkEnabled: nextBulkOn,
            maxPctOff: nextMaxPct,
            nStart: nextNStart,
            nEnd: nextNEnd,
            previewBaseDollars: nextPreview,
        });
    }, [franchiseId]);

    useEffect(() => {
        if (!user) return;
        void getFranchises();
    }, [user, getFranchises]);

    useEffect(() => {
        if (!franchiseId) return;
        void loadAll();
    }, [franchiseId, loadAll]);

    const logisticPreview = useMemo(() => {
        const pct = parseOptionalInt(maxPctOff);
        const ns = parseOptionalInt(nStart);
        const ne = parseOptionalInt(nEnd);
        if (
            pct === null ||
            pct < 1 ||
            pct > 99 ||
            ns === null ||
            ne === null ||
            ne <= ns
        ) {
            return {
                error: "Enter valid percent (1-99) and guest counts (end > start).",
                params: null as null,
                series: [] as { headcount: number; priceCents: number }[],
            };
        }
        /** Asymptotic price as fraction of list (15% off → pay 85% of list → 0.85). */
        const floorMultiplier = 1 - pct / 100;
        const solved = solveMidpointAndSteepness({
            m: floorMultiplier,
            nStart: ns,
            nEnd: ne,
        });
        if (!solved) {
            return {
                error: "These values cannot produce a volume curve. Try wider guest range or lower percent.",
                params: null as null,
                series: [] as { headcount: number; priceCents: number }[],
            };
        }
        const base =
            parseDollarsInputToCents(previewBaseDollars.trim()) ?? 2500;
        if (base <= 0) {
            return {
                error: "Example list price must be greater than zero.",
                params: null as null,
                series: [] as { headcount: number; priceCents: number }[],
            };
        }
        const params = { m: floorMultiplier, r: solved.r, t: solved.t };
        const nMax = Math.max(Math.ceil(ne * 1.2), 50);
        const series = sampleCurve(base, params, 1, nMax, 1);
        return { error: null as string | null, params, series };
    }, [maxPctOff, nStart, nEnd, previewBaseDollars]);

    const chartSeries = bulkEnabled ? logisticPreview.series : [];
    const chartError = bulkEnabled ? logisticPreview.error : null;

    const cateringValid =
        parseRequiredPositiveInt(noticeHours) !== null &&
        (minPeople.trim() === "" || parseOptionalInt(minPeople) !== null) &&
        (minPriceDollars.trim() === "" ||
            parseDollarsInputToCents(minPriceDollars) !== null);

    const deliveryValid =
        (deliveryFeeDollars.trim() === "" ||
            parseDollarsInputToCents(deliveryFeeDollars) !== null) &&
        (maxRadiusMiles.trim() === "" ||
            parseOptionalInt(maxRadiusMiles) !== null) &&
        (perMileDollars.trim() === "" ||
            parseDollarsInputToCents(perMileDollars) !== null);

    const bulkValidForSave =
        bulkEnabled &&
        logisticPreview.params !== null &&
        parseOptionalInt(maxPctOff) !== null &&
        parseOptionalInt(nStart) !== null &&
        parseOptionalInt(nEnd) !== null;

    const handleSaveCatering = async () => {
        if (!franchiseId || !cateringDirty || !cateringValid) return;
        const hours = parseRequiredPositiveInt(noticeHours);
        if (hours === null) return;
        setSavingCatering(true);
        setSaveMessage(null);
        try {
            const minPpl = parseOptionalInt(minPeople);
            const minPrice =
                minPriceDollars.trim() === ""
                    ? null
                    : parseDollarsInputToCents(minPriceDollars);
            if (minPriceDollars.trim() !== "" && minPrice === null) {
                throw new Error("Invalid minimum order total");
            }
            const payload = {
                franchise_id: franchiseId,
                minimum_notice_hours: hours,
                minimum_people_required: minPpl,
                minimum_price: minPrice,
            };
            const result =
                await CateringSettingsStore.getState().upsertCateringConfig(
                    franchiseId,
                    payload,
                );
            if (!result.ok) {
                setSaveMessage(result.error);
                return;
            }
            setInitialSnap((prev) =>
                prev
                    ? {
                        ...prev,
                        noticeHours,
                        minPeople,
                        minPriceDollars,
                    }
                    : prev,
            );
            setSaveMessage("Catering rules saved.");
        } catch (e: unknown) {
            setSaveMessage(
                e instanceof Error ? e.message : "Could not save catering",
            );
        } finally {
            setSavingCatering(false);
        }
    };

    const handleSaveDelivery = async () => {
        if (!franchiseId || !deliveryDirty || !deliveryValid) return;
        setSavingDelivery(true);
        setSaveMessage(null);
        try {
            const fee =
                deliveryFeeDollars.trim() === ""
                    ? null
                    : parseDollarsInputToCents(deliveryFeeDollars);
            if (deliveryFeeDollars.trim() !== "" && fee === null) {
                throw new Error("Invalid delivery fee");
            }
            const miles = parseOptionalInt(maxRadiusMiles);
            const dpm =
                perMileDollars.trim() === ""
                    ? null
                    : parseDollarsInputToCents(perMileDollars);
            if (perMileDollars.trim() !== "" && dpm === null) {
                throw new Error("Invalid per-mile rate");
            }
            const payload = {
                franchise_id: franchiseId,
                does_deliver: doesDeliver,
                delivery_fee: fee,
                max_delivery_radius_miles: miles,
                dollars_per_mile: dpm,
            };
            const result =
                await CateringSettingsStore.getState().upsertDeliveryConfig(
                    franchiseId,
                    payload,
                );
            if (!result.ok) {
                setSaveMessage(result.error);
                return;
            }
            setInitialSnap((prev) =>
                prev
                    ? {
                        ...prev,
                        doesDeliver,
                        deliveryFeeDollars,
                        maxRadiusMiles,
                        perMileDollars,
                    }
                    : prev,
            );
            setSaveMessage("Delivery settings saved.");
        } catch (e: unknown) {
            setSaveMessage(
                e instanceof Error ? e.message : "Could not save delivery",
            );
        } finally {
            setSavingDelivery(false);
        }
    };

    const handleSaveBulk = async () => {
        if (!franchiseId) return;
        setSavingBulk(true);
        setSaveMessage(null);
        try {
            if (!bulkEnabled) {
                if (bulkRowExists) {
                    const delRes =
                        await CateringSettingsStore.getState().deleteBulkDiscount(
                            franchiseId,
                        );
                    if (!delRes.ok) {
                        setSaveMessage(delRes.error);
                        return;
                    }
                }
                setInitialSnap((prev) =>
                    prev
                        ? {
                            ...prev,
                            bulkEnabled: false,
                        }
                        : prev,
                );
                setSaveMessage("Volume discount turned off.");
                return;
            }

            if (!bulkValidForSave || !logisticPreview.params) {
                throw new Error("Fix volume discount fields before saving.");
            }
            const { m: floorM, r, t: tRaw } = logisticPreview.params;
            const t = Math.round(tRaw);
            /** Persist fraction *off* list price (matches column name), not floor multiplier. */
            const percentOff = 1 - floorM;
            const row = {
                franchise_id: franchiseId,
                maximum_percent_off: percentOff,
                steepness: r,
                midpoint: t,
            };
            const upRes =
                await CateringSettingsStore.getState().upsertBulkDiscount(
                    franchiseId,
                    row,
                );
            if (!upRes.ok) {
                setSaveMessage(upRes.error);
                return;
            }
            setInitialSnap((prev) =>
                prev
                    ? {
                        ...prev,
                        bulkEnabled: true,
                        maxPctOff,
                        nStart,
                        nEnd,
                    }
                    : prev,
            );
            setSaveMessage("Volume discount saved.");
        } catch (e: unknown) {
            setSaveMessage(
                e instanceof Error ? e.message : "Could not save volume discount",
            );
        } finally {
            setSavingBulk(false);
        }
    };

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Catering settings
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage catering configuration.
                    </p>
                    <Button
                        onClick={() => signInWithGoogle()}
                        className="mt-6 w-full justify-center rounded-full bg-white px-6 py-3 font-semibold text-primaryBg transition-all hover:opacity-90"
                    >
                        Log in
                    </Button>
                </div>
            </div>
        );
    }

    if (!franchiseId || !franchise) {
        return (
            <div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                <div className="animate-pulse text-white/60">
                    Loading franchise…
                </div>
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-12">
            <div className="flex justify-between flex-col lg:flex-row lg:items-start gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <UtensilsCrossed className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Catering settings
                    </div>
                    <p className="text-white/60">
                        Configure catering lead times, delivery, and volume
                        discounts for your menu and checkout.
                    </p>
                </div>
            </div>

            {loadError && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-4 text-red-100 text-sm">
                    {loadError}
                </div>
            )}
            {saveMessage && (
                <div className="rounded-xl border border-white/15 bg-darkerBg/60 p-4 text-white/80 text-sm">
                    {saveMessage}
                </div>
            )}

            <CateringConfigSection
                minimumNoticeHours={noticeHours}
                minimumPeople={minPeople}
                minimumPriceDollars={minPriceDollars}
                onMinimumNoticeHoursChange={setNoticeHours}
                onMinimumPeopleChange={setMinPeople}
                onMinimumPriceDollarsChange={setMinPriceDollars}
                onSave={handleSaveCatering}
                saving={savingCatering}
                canSave={cateringDirty && cateringValid}
            />

            <DeliveryConfigSection
                doesDeliver={doesDeliver}
                onDoesDeliverChange={setDoesDeliver}
                deliveryFeeDollars={deliveryFeeDollars}
                maxRadiusMiles={maxRadiusMiles}
                dollarsPerMileDollars={perMileDollars}
                onDeliveryFeeDollarsChange={setDeliveryFeeDollars}
                onMaxRadiusMilesChange={setMaxRadiusMiles}
                onDollarsPerMileDollarsChange={setPerMileDollars}
                onSave={handleSaveDelivery}
                saving={savingDelivery}
                canSave={deliveryDirty && deliveryValid}
            />

            <BulkDiscountConfigSection
                bulkEnabled={bulkEnabled}
                onBulkEnabledChange={setBulkEnabled}
                maxPercentOff={maxPctOff}
                nStart={nStart}
                nEnd={nEnd}
                previewBasePriceDollars={previewBaseDollars}
                onMaxPercentOffChange={setMaxPctOff}
                onNStartChange={setNStart}
                onNEndChange={setNEnd}
                onPreviewBasePriceDollarsChange={setPreviewBaseDollars}
                chartSeries={chartSeries}
                formatPriceCents={formatPriceCents}
                onSave={handleSaveBulk}
                saving={savingBulk}
                canSave={
                    bulkDirty &&
                    (bulkEnabled ? bulkValidForSave : bulkRowExists)
                }
                chartError={chartError}
            />
        </div>
    );
}
