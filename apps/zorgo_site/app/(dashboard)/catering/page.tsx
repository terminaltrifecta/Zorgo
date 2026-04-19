"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { UtensilsCrossed } from "lucide-react";
import { useController, useForm, useWatch } from "react-hook-form";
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
    formatCentsAsDollars,
    sampleCurve,
} from "@/lib/catering/logisticBulkDiscount";
import {
    bulkFormSchema,
    type BulkFormSubmit,
    type BulkFormValues,
    cateringFormSchema,
    type CateringFormSubmit,
    type CateringFormValues,
    deliveryFormSchema,
    type DeliveryFormSubmit,
    type DeliveryFormValues,
} from "@/lib/catering/cateringSettingsSchemas";

const defaultCateringValues: CateringFormValues = {
    doesCater: false,
    noticeHours: "48",
    minPeople: "",
    minPriceDollars: "",
};

const defaultDeliveryValues: DeliveryFormValues = {
    doesDeliver: false,
    deliveryFeeDollars: "",
    maxRadiusMiles: "",
    dollarsPerMileDollars: "",
};

const defaultBulkValues: BulkFormValues = {
    bulkEnabled: false,
    maxPctOff: "25",
    nStart: "20",
    nEnd: "80",
    previewBasePriceDollars: "25.00",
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
    const [savingCatering, setSavingCatering] = useState(false);
    const [savingDelivery, setSavingDelivery] = useState(false);
    const [savingBulk, setSavingBulk] = useState(false);
    const [saveMessage, setSaveMessage] = useState<string | null>(null);
    const [togglingCateringSwitch, setTogglingCateringSwitch] = useState(false);
    const [togglingDeliverySwitch, setTogglingDeliverySwitch] = useState(false);
    const [togglingBulkSwitch, setTogglingBulkSwitch] = useState(false);

    const cateringForm = useForm<
        CateringFormValues,
        unknown,
        CateringFormSubmit
    >({
        resolver: zodResolver(cateringFormSchema),
        mode: "onChange",
        defaultValues: defaultCateringValues,
    });

    const deliveryForm = useForm<
        DeliveryFormValues,
        unknown,
        DeliveryFormSubmit
    >({
        resolver: zodResolver(deliveryFormSchema),
        mode: "onChange",
        defaultValues: defaultDeliveryValues,
    });

    const bulkForm = useForm<BulkFormValues, unknown, BulkFormSubmit>({
        resolver: zodResolver(bulkFormSchema),
        mode: "onChange",
        defaultValues: defaultBulkValues,
    });

    const {
        field: doesCaterField,
    } = useController({
        control: cateringForm.control,
        name: "doesCater",
    });
    const {
        field: noticeHoursField,
        fieldState: { error: noticeHoursError },
    } = useController({
        control: cateringForm.control,
        name: "noticeHours",
    });
    const {
        field: minPeopleField,
        fieldState: { error: minPeopleError },
    } = useController({
        control: cateringForm.control,
        name: "minPeople",
    });
    const {
        field: minPriceField,
        fieldState: { error: minPriceError },
    } = useController({
        control: cateringForm.control,
        name: "minPriceDollars",
    });

    const {
        field: doesDeliverField,
    } = useController({
        control: deliveryForm.control,
        name: "doesDeliver",
    });
    const {
        field: deliveryFeeField,
        fieldState: { error: deliveryFeeError },
    } = useController({
        control: deliveryForm.control,
        name: "deliveryFeeDollars",
    });
    const {
        field: maxRadiusField,
        fieldState: { error: maxRadiusError },
    } = useController({
        control: deliveryForm.control,
        name: "maxRadiusMiles",
    });
    const {
        field: perMileField,
        fieldState: { error: perMileError },
    } = useController({
        control: deliveryForm.control,
        name: "dollarsPerMileDollars",
    });

    const {
        field: bulkEnabledField,
    } = useController({
        control: bulkForm.control,
        name: "bulkEnabled",
    });
    const {
        field: maxPctOffField,
        fieldState: { error: maxPctOffError },
    } = useController({
        control: bulkForm.control,
        name: "maxPctOff",
    });
    const {
        field: nStartField,
        fieldState: { error: nStartError },
    } = useController({
        control: bulkForm.control,
        name: "nStart",
    });
    const {
        field: nEndField,
        fieldState: { error: nEndError },
    } = useController({
        control: bulkForm.control,
        name: "nEnd",
    });
    const {
        field: previewBaseField,
        fieldState: { error: previewBaseError },
    } = useController({
        control: bulkForm.control,
        name: "previewBasePriceDollars",
    });

    const bulkValues = useWatch({
        control: bulkForm.control,
    });

    const loadAll = useCallback(async () => {
        if (!franchiseId) return;
        setLoadError(null);

        const res = await CateringSettingsStore.getState().loadAll(franchiseId);
        if (!res.ok) {
            setLoadError(res.error);
            return;
        }

        const cat = res.data.catering as CateringConfigRow | null;
        const del = res.data.delivery as DeliveryConfigRow | null;
        const bulk = res.data.bulk as BulkDiscountRow | null;

        const nextCateringValues: CateringFormValues = cat
            ? {
                doesCater: cat.does_cater === true,
                noticeHours: String(cat.minimum_notice_hours ?? 48),
                minPeople:
                    cat.minimum_people_required != null
                        ? String(cat.minimum_people_required)
                        : "",
                minPriceDollars: centsToDollarsInput(cat.minimum_price),
            }
            : defaultCateringValues;

        const nextDeliveryValues: DeliveryFormValues = del
            ? {
                doesDeliver: del.does_deliver === true,
                deliveryFeeDollars: centsToDollarsInput(del.delivery_fee ?? null),
                maxRadiusMiles:
                    del.max_delivery_radius_miles != null
                        ? String(del.max_delivery_radius_miles)
                        : "",
                dollarsPerMileDollars: centsToDollarsInput(
                    del.dollars_per_mile ?? null,
                ),
            }
            : defaultDeliveryValues;

        let nextBulkValues = defaultBulkValues;
        if (bulk) {
            const percentOff = Number(bulk.maximum_percent_off);
            const r = Number(bulk.steepness);
            const t = Number(bulk.midpoint);
            const isActive = bulk.is_active === true;

            if (percentOff > 0 && percentOff < 1 && r > 0 && Number.isFinite(t)) {
                const anchors = approximateHeadcountAnchors({
                    m: 1 - percentOff,
                    r,
                    t,
                });

                nextBulkValues = {
                    ...defaultBulkValues,
                    bulkEnabled: isActive,
                    maxPctOff: String(
                        Math.min(99, Math.max(1, Math.round(percentOff * 100))),
                    ),
                    nStart: anchors ? String(anchors.nStart) : defaultBulkValues.nStart,
                    nEnd: anchors ? String(anchors.nEnd) : defaultBulkValues.nEnd,
                };
            } else {
                nextBulkValues = {
                    ...defaultBulkValues,
                    bulkEnabled: isActive,
                };
            }
        }

        cateringForm.reset(nextCateringValues);
        deliveryForm.reset(nextDeliveryValues);
        bulkForm.reset(nextBulkValues);
    }, [bulkForm, cateringForm, deliveryForm, franchiseId]);

    useEffect(() => {
        if (!user) return;
        void getFranchises();
    }, [getFranchises, user]);

    useEffect(() => {
        if (!franchiseId) return;
        void loadAll();
    }, [franchiseId, loadAll]);

    const handleDoesCaterToggle = useCallback(
        async (next: boolean) => {
            if (!franchiseId) return;
            setTogglingCateringSwitch(true);
            setSaveMessage(null);
            const res =
                await CateringSettingsStore.getState().patchCateringDoesCater(
                    franchiseId,
                    next,
                );
            if (!res.ok) {
                setSaveMessage(res.error);
            } else {
                if (res.mode === "inserted_defaults") {
                    cateringForm.reset({
                        ...defaultCateringValues,
                        doesCater: true,
                    });
                } else {
                    cateringForm.setValue("doesCater", next, {
                        shouldDirty: false,
                    });
                }
            }
            setTogglingCateringSwitch(false);
        },
        [cateringForm, franchiseId],
    );

    const handleBulkActiveToggle = useCallback(
        async (next: boolean) => {
            if (!franchiseId) return;
            setTogglingBulkSwitch(true);
            setSaveMessage(null);
            const res =
                await CateringSettingsStore.getState().setBulkDiscountIsActive(
                    franchiseId,
                    next,
                );
            if (!res.ok) {
                setSaveMessage(res.error);
            } else {
                if (res.mode === "inserted_defaults") {
                    bulkForm.reset({
                        ...defaultBulkValues,
                        bulkEnabled: true,
                    });
                } else {
                    bulkForm.setValue("bulkEnabled", next, {
                        shouldDirty: false,
                    });
                }
            }
            setTogglingBulkSwitch(false);
        },
        [bulkForm, franchiseId],
    );

    const handleDoesDeliverToggle = useCallback(
        async (next: boolean) => {
            if (!franchiseId) return;
            setTogglingDeliverySwitch(true);
            setSaveMessage(null);
            const res =
                await CateringSettingsStore.getState().patchDeliveryDoesDeliver(
                    franchiseId,
                    next,
                );
            if (!res.ok) {
                setSaveMessage(res.error);
            } else {
                if (res.mode === "inserted_defaults") {
                    deliveryForm.reset({
                        ...defaultDeliveryValues,
                        doesDeliver: true,
                    });
                } else {
                    deliveryForm.setValue("doesDeliver", next, {
                        shouldDirty: false,
                    });
                }
            }
            setTogglingDeliverySwitch(false);
        },
        [deliveryForm, franchiseId],
    );

    const logisticPreview = useMemo(() => {
        if (!bulkValues.bulkEnabled) {
            return {
                error: null as string | null,
                series: [] as { headcount: number; priceCents: number }[],
            };
        }

        const parsed = bulkFormSchema.safeParse(bulkValues);
        if (!parsed.success || !parsed.data.bulkEnabled) {
            return {
                error: null as string | null,
                series: [] as { headcount: number; priceCents: number }[],
            };
        }

        const params = {
            m: 1 - parsed.data.maximum_percent_off,
            r: parsed.data.steepness,
            t: parsed.data.midpoint,
        };
        const nMax = Math.max(Math.ceil(parsed.data.nEnd * 1.2), 50);

        return {
            error: null as string | null,
            series: sampleCurve(
                parsed.data.previewBaseCents,
                params,
                1,
                nMax,
                1,
            ),
        };
    }, [bulkValues]);

    const handleSaveCatering = cateringForm.handleSubmit(async (values) => {
        if (!franchiseId || !cateringForm.formState.isDirty) return;

        setSavingCatering(true);
        setSaveMessage(null);

        try {
            const result =
                await CateringSettingsStore.getState().upsertCateringConfig(
                    franchiseId,
                    {
                        franchise_id: franchiseId,
                        ...values,
                    },
                );

            if (!result.ok) {
                setSaveMessage(result.error);
                return;
            }

            cateringForm.reset(cateringForm.getValues());
            setSaveMessage("Catering rules saved.");
        } catch (e: unknown) {
            setSaveMessage(
                e instanceof Error ? e.message : "Could not save catering",
            );
        } finally {
            setSavingCatering(false);
        }
    });

    const handleSaveDelivery = deliveryForm.handleSubmit(async (values) => {
        if (!franchiseId || !deliveryForm.formState.isDirty) return;

        setSavingDelivery(true);
        setSaveMessage(null);

        try {
            const result =
                await CateringSettingsStore.getState().upsertDeliveryConfig(
                    franchiseId,
                    {
                        franchise_id: franchiseId,
                        ...values,
                    },
                );

            if (!result.ok) {
                setSaveMessage(result.error);
                return;
            }

            deliveryForm.reset(deliveryForm.getValues());
            setSaveMessage("Delivery settings saved.");
        } catch (e: unknown) {
            setSaveMessage(
                e instanceof Error ? e.message : "Could not save delivery",
            );
        } finally {
            setSavingDelivery(false);
        }
    });

    const handleSaveBulk = bulkForm.handleSubmit(async (values) => {
        if (!franchiseId) return;

        setSavingBulk(true);
        setSaveMessage(null);

        try {
            if (!values.bulkEnabled) {
                if (bulkRowExists) {
                    const offRes =
                        await CateringSettingsStore.getState().setBulkDiscountIsActive(
                            franchiseId,
                            false,
                        );

                    if (!offRes.ok) {
                        setSaveMessage(offRes.error);
                        return;
                    }
                }

                bulkForm.reset({
                    ...bulkForm.getValues(),
                    bulkEnabled: false,
                });
                setSaveMessage("Volume discount turned off.");
                return;
            }

            const upRes =
                await CateringSettingsStore.getState().upsertBulkDiscount(
                    franchiseId,
                    {
                        franchise_id: franchiseId,
                        maximum_percent_off: values.maximum_percent_off,
                        steepness: values.steepness,
                        midpoint: values.midpoint,
                        is_active: true,
                    },
                );

            if (!upRes.ok) {
                setSaveMessage(upRes.error);
                return;
            }

            bulkForm.reset({
                ...bulkForm.getValues(),
                bulkEnabled: true,
            });
            setSaveMessage("Volume discount saved.");
        } catch (e: unknown) {
            setSaveMessage(
                e instanceof Error ? e.message : "Could not save volume discount",
            );
        } finally {
            setSavingBulk(false);
        }
    });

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
                doesCater={doesCaterField.value}
                onDoesCaterChange={handleDoesCaterToggle}
                doesCaterToggleDisabled={togglingCateringSwitch}
                minimumNoticeHours={noticeHoursField.value}
                minimumPeople={minPeopleField.value}
                minimumPriceDollars={minPriceField.value}
                minimumNoticeHoursError={noticeHoursError?.message}
                minimumPeopleError={minPeopleError?.message}
                minimumPriceDollarsError={minPriceError?.message}
                onMinimumNoticeHoursChange={noticeHoursField.onChange}
                onMinimumPeopleChange={minPeopleField.onChange}
                onMinimumPriceDollarsChange={minPriceField.onChange}
                onSave={handleSaveCatering}
                saving={savingCatering}
                canSave={
                    cateringForm.formState.isDirty &&
                    cateringForm.formState.isValid
                }
            />

            <DeliveryConfigSection
                doesDeliver={doesDeliverField.value}
                onDoesDeliverChange={handleDoesDeliverToggle}
                doesDeliverToggleDisabled={togglingDeliverySwitch}
                deliveryFeeDollars={deliveryFeeField.value}
                maxRadiusMiles={maxRadiusField.value}
                dollarsPerMileDollars={perMileField.value}
                deliveryFeeDollarsError={deliveryFeeError?.message}
                maxRadiusMilesError={maxRadiusError?.message}
                dollarsPerMileDollarsError={perMileError?.message}
                onDeliveryFeeDollarsChange={deliveryFeeField.onChange}
                onMaxRadiusMilesChange={maxRadiusField.onChange}
                onDollarsPerMileDollarsChange={perMileField.onChange}
                onSave={handleSaveDelivery}
                saving={savingDelivery}
                canSave={
                    deliveryForm.formState.isDirty &&
                    deliveryForm.formState.isValid
                }
            />

            <BulkDiscountConfigSection
                bulkEnabled={bulkEnabledField.value}
                onBulkEnabledChange={handleBulkActiveToggle}
                bulkToggleDisabled={togglingBulkSwitch}
                maxPercentOff={maxPctOffField.value}
                nStart={nStartField.value}
                nEnd={nEndField.value}
                previewBasePriceDollars={previewBaseField.value}
                maxPercentOffError={maxPctOffError?.message}
                nStartError={nStartError?.message}
                nEndError={nEndError?.message}
                previewBasePriceDollarsError={previewBaseError?.message}
                onMaxPercentOffChange={maxPctOffField.onChange}
                onNStartChange={nStartField.onChange}
                onNEndChange={nEndField.onChange}
                onPreviewBasePriceDollarsChange={previewBaseField.onChange}
                chartSeries={logisticPreview.series}
                formatPriceCents={formatPriceCents}
                onSave={handleSaveBulk}
                saving={savingBulk}
                canSave={
                    bulkForm.formState.isDirty &&
                    bulkEnabledField.value &&
                    bulkForm.formState.isValid
                }
                chartError={null}
            />
        </div>
    );
}
