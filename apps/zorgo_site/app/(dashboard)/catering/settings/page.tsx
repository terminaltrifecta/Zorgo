"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LocationStore } from "@zorgo";
import CateringSettingsStore from "@/stores/slices/CateringSettingsStore";
import {
    cateringFormSchema,
    deliveryFormSchema,
    bulkFormSchema,
    parseBulkInputs,
    type CateringFormValues,
    type DeliveryFormValues,
    type BulkFormValues,
} from "@/lib/catering/cateringSettingsSchemas";
import {
    sampleCurve,
    approximateHeadcountAnchors,
    formatCentsAsDollars,
} from "@/lib/catering/logisticBulkDiscount";
import { CateringConfigSection } from "../components/CateringConfigSection";
import { DeliveryConfigSection } from "../components/DeliveryConfigSection";
import { BulkDiscountConfigSection } from "../components/BulkDiscountConfigSection";
import type { BulkDiscountChartPoint } from "../components/BulkDiscountCurveChart";
import type { FranchiseFeatureConfig } from "@zorgo/universal/franchiseFeatureConfigs";

function centsToDisplay(cents: number | null | undefined): string {
    if (cents == null) return "";
    return formatCentsAsDollars(cents);
}

function initCateringForm(config: FranchiseFeatureConfig<"catering"> | null): CateringFormValues {
    return {
        doesCater: config?.does_cater ?? false,
        noticeHours: config?.minimum_notice_hours?.toString() ?? "",
        minPeople: config?.minimum_people_required?.toString() ?? "",
        minPriceDollars: centsToDisplay(config?.minimum_price),
        notificationEmail: config?.notification_email ?? "",
    };
}

function initDeliveryForm(config: FranchiseFeatureConfig<"delivery"> | null): DeliveryFormValues {
    return {
        doesDeliver: config?.does_deliver ?? false,
        deliveryFeeDollars: centsToDisplay(config?.delivery_fee_cents),
        maxRadiusMiles: config?.max_delivery_radius_miles?.toString() ?? "",
        centsPerMileDollars: centsToDisplay(config?.cents_per_mile),
    };
}

function initBulkForm(config: FranchiseFeatureConfig<"catering_bulk_discount"> | null): BulkFormValues {
    if (!config?.steepness || !config?.midpoint || !config?.maximum_percent_off) {
        return { bulkEnabled: false, maxPctOff: "", nStart: "", nEnd: "", previewBasePriceDollars: "" };
    }
    const anchors = approximateHeadcountAnchors({
        m: 1 - config.maximum_percent_off,
        r: config.steepness,
        t: config.midpoint,
    });
    return {
        bulkEnabled: config.is_active ?? false,
        maxPctOff: Math.round(config.maximum_percent_off * 100).toString(),
        nStart: anchors?.nStart.toString() ?? "",
        nEnd: anchors?.nEnd.toString() ?? "",
        previewBasePriceDollars: "",
    };
}

type FieldErrors<T> = Partial<Record<keyof T, string>>;

export default function CateringSettingsPage() {
    const router = useRouter();
    const franchiseId = LocationStore((s) => s.franchiseId);
    const store = CateringSettingsStore.getState();

    const [loaded, setLoaded] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [cateringForm, setCateringForm] = useState<CateringFormValues>(initCateringForm(null));
    const [cateringSaved, setCateringSaved] = useState<CateringFormValues>(initCateringForm(null));
    const [cateringErrors, setCateringErrors] = useState<FieldErrors<CateringFormValues>>({});
    const [cateringSaving, setCateringSaving] = useState(false);

    const [deliveryForm, setDeliveryForm] = useState<DeliveryFormValues>(initDeliveryForm(null));
    const [deliverySaved, setDeliverySaved] = useState<DeliveryFormValues>(initDeliveryForm(null));
    const [deliveryErrors, setDeliveryErrors] = useState<FieldErrors<DeliveryFormValues>>({});
    const [deliverySaving, setDeliverySaving] = useState(false);

    const [bulkForm, setBulkForm] = useState<BulkFormValues>(initBulkForm(null));
    const [bulkSaved, setBulkSaved] = useState<BulkFormValues>(initBulkForm(null));
    const [bulkErrors, setBulkErrors] = useState<FieldErrors<BulkFormValues>>({});
    const [bulkSaving, setBulkSaving] = useState(false);

    useEffect(() => {
        if (!franchiseId) return;
        store.loadAll(franchiseId).then((result) => {
            if (!result.ok) {
                setLoadError(result.error);
                return;
            }
            const catering = initCateringForm(result.data.catering);
            const delivery = initDeliveryForm(result.data.delivery);
            const bulk = initBulkForm(result.data.bulk);
            setCateringForm(catering);
            setCateringSaved(catering);
            setDeliveryForm(delivery);
            setDeliverySaved(delivery);
            setBulkForm(bulk);
            setBulkSaved(bulk);
            setLoaded(true);
        });
    }, [franchiseId]);

    const cateringDirty = JSON.stringify(cateringForm) !== JSON.stringify(cateringSaved);
    const deliveryDirty = JSON.stringify(deliveryForm) !== JSON.stringify(deliverySaved);
    const bulkDirty = JSON.stringify(bulkForm) !== JSON.stringify(bulkSaved);

    const chartSeries = useMemo<BulkDiscountChartPoint[]>(() => {
        if (!bulkForm.bulkEnabled) return [];
        const parsed = parseBulkInputs(bulkForm);
        if (!parsed.ok || !parsed.data.bulkEnabled) return [];
        const { steepness, midpoint, maximum_percent_off, previewBaseCents, nStart, nEnd } = parsed.data;
        return sampleCurve(
            previewBaseCents,
            { m: 1 - maximum_percent_off, r: steepness, t: midpoint },
            1,
            Math.max(nEnd * 1.5, 100),
            Math.max(1, Math.floor((nEnd * 1.5) / 40)),
        );
    }, [bulkForm]);

    const handleCateringSave = async () => {
        if (!franchiseId) return;
        const result = cateringFormSchema.safeParse(cateringForm);
        if (!result.success) {
            const errs: FieldErrors<CateringFormValues> = {};
            for (const issue of result.error.issues) {
                const key = issue.path[0] as keyof CateringFormValues;
                if (key) errs[key] = issue.message;
            }
            setCateringErrors(errs);
            return;
        }
        setCateringErrors({});
        setCateringSaving(true);
        const op = await store.upsertCateringConfig(franchiseId, result.data);
        setCateringSaving(false);
        if (op.ok) setCateringSaved(cateringForm);
    };

    const handleDeliverySave = async () => {
        if (!franchiseId) return;
        const result = deliveryFormSchema.safeParse(deliveryForm);
        if (!result.success) {
            const errs: FieldErrors<DeliveryFormValues> = {};
            for (const issue of result.error.issues) {
                const key = issue.path[0] as keyof DeliveryFormValues;
                if (key) errs[key] = issue.message;
            }
            setDeliveryErrors(errs);
            return;
        }
        setDeliveryErrors({});
        setDeliverySaving(true);
        const op = await store.upsertDeliveryConfig(franchiseId, result.data);
        setDeliverySaving(false);
        if (op.ok) setDeliverySaved(deliveryForm);
    };

    const handleBulkSave = async () => {
        if (!franchiseId) return;
        const result = bulkFormSchema.safeParse(bulkForm);
        if (!result.success) {
            const errs: FieldErrors<BulkFormValues> = {};
            for (const issue of result.error.issues) {
                const key = issue.path[0] as keyof BulkFormValues;
                if (key) errs[key] = issue.message;
            }
            setBulkErrors(errs);
            return;
        }
        setBulkErrors({});
        setBulkSaving(true);
        const data = result.data;
        let op;
        if (!data.bulkEnabled) {
            op = await store.deleteBulkDiscount(franchiseId);
        } else {
            op = await store.upsertBulkDiscount(franchiseId, {
                maximum_percent_off: data.maximum_percent_off,
                steepness: data.steepness,
                midpoint: data.midpoint,
                is_active: true,
            });
        }
        setBulkSaving(false);
        if (op.ok) setBulkSaved(bulkForm);
    };

    if (!franchiseId || !loaded) {
        return (
            <div className="w-full min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                {loadError ? (
                    <p className="text-red-300">{loadError}</p>
                ) : (
                    <div className="animate-pulse text-white/60">Loading settings...</div>
                )}
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-10">
            <div className="flex flex-col gap-3">
                <button
                    onClick={() => router.push("/catering")}
                    className="flex items-center gap-2 text-white/50 hover:text-white transition-colors text-sm w-fit"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to catering items
                </button>
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                    Catering settings
                </h1>
                <p className="text-white/60">
                    Configure catering rules, delivery options, and volume discounting for this franchise.
                </p>
            </div>

            <CateringConfigSection
                doesCater={cateringForm.doesCater}
                onDoesCaterChange={async (v) => {
                    setCateringForm((f) => ({ ...f, doesCater: v }));
                    if (franchiseId) await store.patchCateringDoesCater(franchiseId, v);
                }}
                notificationEmail={cateringForm.notificationEmail}
                onNotificationEmailChange={(v) => setCateringForm((f) => ({ ...f, notificationEmail: v }))}
                notificationEmailError={cateringErrors.notificationEmail}
                minimumNoticeHours={cateringForm.noticeHours}
                onMinimumNoticeHoursChange={(v) => setCateringForm((f) => ({ ...f, noticeHours: v }))}
                minimumNoticeHoursError={cateringErrors.noticeHours}
                minimumPeople={cateringForm.minPeople}
                onMinimumPeopleChange={(v) => setCateringForm((f) => ({ ...f, minPeople: v }))}
                minimumPeopleError={cateringErrors.minPeople}
                minimumPriceDollars={cateringForm.minPriceDollars}
                onMinimumPriceDollarsChange={(v) => setCateringForm((f) => ({ ...f, minPriceDollars: v }))}
                minimumPriceDollarsError={cateringErrors.minPriceDollars}
                onSave={handleCateringSave}
                saving={cateringSaving}
                canSave={cateringDirty}
            />

            <DeliveryConfigSection
                doesDeliver={deliveryForm.doesDeliver}
                onDoesDeliverChange={async (v) => {
                    setDeliveryForm((f) => ({ ...f, doesDeliver: v }));
                    if (franchiseId) await store.patchDeliveryDoesDeliver(franchiseId, v);
                }}
                deliveryFeeDollars={deliveryForm.deliveryFeeDollars}
                onDeliveryFeeDollarsChange={(v) => setDeliveryForm((f) => ({ ...f, deliveryFeeDollars: v }))}
                deliveryFeeDollarsError={deliveryErrors.deliveryFeeDollars}
                maxRadiusMiles={deliveryForm.maxRadiusMiles}
                onMaxRadiusMilesChange={(v) => setDeliveryForm((f) => ({ ...f, maxRadiusMiles: v }))}
                maxRadiusMilesError={deliveryErrors.maxRadiusMiles}
                dollarsPerMileDollars={deliveryForm.centsPerMileDollars}
                onDollarsPerMileDollarsChange={(v) => setDeliveryForm((f) => ({ ...f, centsPerMileDollars: v }))}
                dollarsPerMileDollarsError={deliveryErrors.centsPerMileDollars}
                onSave={handleDeliverySave}
                saving={deliverySaving}
                canSave={deliveryDirty}
            />

            <BulkDiscountConfigSection
                bulkEnabled={bulkForm.bulkEnabled}
                onBulkEnabledChange={async (v) => {
                    setBulkForm((f) => ({ ...f, bulkEnabled: v }));
                    if (franchiseId) await store.setBulkDiscountIsActive(franchiseId, v);
                }}
                maxPercentOff={bulkForm.maxPctOff}
                onMaxPercentOffChange={(v) => setBulkForm((f) => ({ ...f, maxPctOff: v }))}
                maxPercentOffError={bulkErrors.maxPctOff}
                nStart={bulkForm.nStart}
                onNStartChange={(v) => setBulkForm((f) => ({ ...f, nStart: v }))}
                nStartError={bulkErrors.nStart}
                nEnd={bulkForm.nEnd}
                onNEndChange={(v) => setBulkForm((f) => ({ ...f, nEnd: v }))}
                nEndError={bulkErrors.nEnd}
                previewBasePriceDollars={bulkForm.previewBasePriceDollars}
                onPreviewBasePriceDollarsChange={(v) => setBulkForm((f) => ({ ...f, previewBasePriceDollars: v }))}
                previewBasePriceDollarsError={bulkErrors.previewBasePriceDollars}
                chartSeries={chartSeries}
                formatPriceCents={(cents) => `$${formatCentsAsDollars(cents)}`}
                onSave={handleBulkSave}
                saving={bulkSaving}
                canSave={bulkDirty}
            />
        </div>
    );
}
