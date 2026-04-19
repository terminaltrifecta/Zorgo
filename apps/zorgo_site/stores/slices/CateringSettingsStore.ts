import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type { PostgrestError } from "@supabase/supabase-js";
import { LocationStore } from "@zorgo";
import { solveMidpointAndSteepness } from "@/lib/catering/logisticBulkDiscount";

export type CateringConfigRow = {
    id?: number;
    franchise_id: number;
    minimum_notice_hours: number;
    minimum_people_required: number | null;
    minimum_price: number | null;
    does_cater?: boolean | null;
};

export type DeliveryConfigRow = {
    id?: number;
    franchise_id: number;
    does_deliver: boolean;
    delivery_fee: number | null;
    max_delivery_radius_miles: number | null;
    dollars_per_mile: number | null;
};

export type BulkDiscountRow = {
    franchise_id: number;
    maximum_percent_off: number;
    steepness: number;
    midpoint: number;
    is_active?: boolean | null;
};

export type CateringSettingsLoadData = {
    catering: CateringConfigRow | null;
    delivery: DeliveryConfigRow | null;
    bulk: BulkDiscountRow | null;
};

export type CateringSettingsOpResult =
    | { ok: true }
    | { ok: false; error: string };

export type ToggleConfigResult =
    | { ok: true; mode: "noop" | "updated" | "inserted_defaults" }
    | { ok: false; error: string };

export type CateringConfigWrite = {
    franchise_id: number;
    minimum_notice_hours: number;
    minimum_people_required: number | null;
    minimum_price: number | null;
    does_cater: boolean;
};

export type DeliveryConfigWrite = {
    franchise_id: number;
    does_deliver: boolean;
    delivery_fee: number | null;
    max_delivery_radius_miles: number | null;
    dollars_per_mile: number | null;
};

interface CateringSettingsState {
    cateringRowId: number | null;
    deliveryRowId: number | null;
    bulkRowExists: boolean;

    wasCallSuccessful: (
        functionName: string,
        onSuccess: () => void,
        error?: PostgrestError | null,
    ) => boolean;

    loadAll: (
        franchiseId: number,
    ) => Promise<
        { ok: true; data: CateringSettingsLoadData } | { ok: false; error: string }
    >;

    upsertCateringConfig: (
        franchiseId: number,
        payload: CateringConfigWrite,
    ) => Promise<CateringSettingsOpResult>;

    upsertDeliveryConfig: (
        franchiseId: number,
        payload: DeliveryConfigWrite,
    ) => Promise<CateringSettingsOpResult>;

    upsertBulkDiscount: (
        franchiseId: number,
        payload: Omit<BulkDiscountRow, "franchise_id"> & {
            franchise_id: number;
        },
    ) => Promise<CateringSettingsOpResult>;

    deleteBulkDiscount: (franchiseId: number) => Promise<CateringSettingsOpResult>;

    /** Toggle `does_cater` immediately; inserts a row with `restIfInsert` when none exists. */
    patchCateringDoesCater: (
        franchiseId: number,
        doesCater: boolean,
    ) => Promise<ToggleConfigResult>;

    /** Toggle `does_deliver` immediately; inserts a row with `restIfInsert` when none exists. */
    patchDeliveryDoesDeliver: (
        franchiseId: number,
        doesDeliver: boolean,
    ) => Promise<ToggleConfigResult>;

    /** Toggle `is_active` on bulk discounting; inserts full row when enabling and none exists. */
    setBulkDiscountIsActive: (
        franchiseId: number,
        isActive: boolean,
    ) => Promise<ToggleConfigResult>;
}

function pgErrorMessage(error: PostgrestError | null): string {
    if (!error) return "Unknown error";
    return error.message || error.code || "Database error";
}

function getDefaultBulkInsertValues() {
    const maximum_percent_off = 0.25;
    const solved = solveMidpointAndSteepness({
        m: 1 - maximum_percent_off,
        nStart: 20,
        nEnd: 80,
    });

    if (!solved) {
        return null;
    }

    return {
        maximum_percent_off,
        steepness: solved.r,
        midpoint: Math.round(solved.t),
    };
}

const CateringSettingsStore = create<CateringSettingsState>()(
    immer((set, get) => ({
        cateringRowId: null,
        deliveryRowId: null,
        bulkRowExists: false,

        wasCallSuccessful: (functionName, onSuccess, error) => {
            if (error) {
                console.log(`[CATERING SETTINGS] Error in ${functionName}:`);
                console.log("postgres error: " + JSON.stringify(error, null, 2));
                return false;
            }
            console.log(`[CATERING SETTINGS] Success in ${functionName}`);
            onSuccess();
            return true;
        },

        loadAll: async (franchiseId) => {
            const client = LocationStore.getState().supabaseClient;

            const { data: catering, error: catErr } = await client
                .from("franchise_catering_config")
                .select("*")
                .eq("franchise_id", franchiseId)
                .maybeSingle();

            if (catErr) {
                return { ok: false as const, error: pgErrorMessage(catErr) };
            }

            const { data: delivery, error: delErr } = await client
                .from("franchise_delivery_config")
                .select("*")
                .eq("franchise_id", franchiseId)
                .maybeSingle();

            if (delErr) {
                return { ok: false as const, error: pgErrorMessage(delErr) };
            }

            const { data: bulk, error: bulkErr } = await client
                .from("franchise_catering_bulk_discounting")
                .select("*")
                .eq("franchise_id", franchiseId)
                .maybeSingle();

            if (bulkErr) {
                return { ok: false as const, error: pgErrorMessage(bulkErr) };
            }

            const catRow = catering as CateringConfigRow | null;
            const delRow = delivery as DeliveryConfigRow | null;
            const bulkRow = bulk as BulkDiscountRow | null;

            set((draft) => {
                draft.cateringRowId = catRow?.id ?? null;
                draft.deliveryRowId = delRow?.id ?? null;
                draft.bulkRowExists = !!bulkRow;
            });

            return {
                ok: true as const,
                data: {
                    catering: catRow,
                    delivery: delRow,
                    bulk: bulkRow,
                },
            };
        },

        upsertCateringConfig: async (franchiseId, payload) => {
            if (payload.franchise_id !== franchiseId) {
                return { ok: false, error: "Franchise mismatch" };
            }
            const client = LocationStore.getState().supabaseClient;
            const rowId = get().cateringRowId;

            if (rowId != null) {
                const { error } = await client
                    .from("franchise_catering_config")
                    .update({
                        minimum_notice_hours: payload.minimum_notice_hours,
                        minimum_people_required: payload.minimum_people_required,
                        minimum_price: payload.minimum_price,
                        does_cater: payload.does_cater,
                    })
                    .eq("id", rowId);

                const ok = get().wasCallSuccessful(
                    "upsertCateringConfig.update",
                    () => {},
                    error,
                );
                return ok ? { ok: true } : { ok: false, error: pgErrorMessage(error) };
            }

            const { data, error } = await client
                .from("franchise_catering_config")
                .insert(payload)
                .select("id")
                .single();

            const ok = get().wasCallSuccessful(
                "upsertCateringConfig.insert",
                () => {
                    if (data?.id) {
                        set((d) => {
                            d.cateringRowId = data.id as number;
                        });
                    }
                },
                error,
            );
            return ok ? { ok: true } : { ok: false, error: pgErrorMessage(error) };
        },

        upsertDeliveryConfig: async (franchiseId, payload) => {
            if (payload.franchise_id !== franchiseId) {
                return { ok: false, error: "Franchise mismatch" };
            }
            const client = LocationStore.getState().supabaseClient;
            const rowId = get().deliveryRowId;

            if (rowId != null) {
                const { error } = await client
                    .from("franchise_delivery_config")
                    .update({
                        does_deliver: payload.does_deliver,
                        delivery_fee: payload.delivery_fee,
                        max_delivery_radius_miles:
                            payload.max_delivery_radius_miles,
                        dollars_per_mile: payload.dollars_per_mile,
                    })
                    .eq("id", rowId);

                const ok = get().wasCallSuccessful(
                    "upsertDeliveryConfig.update",
                    () => {},
                    error,
                );
                return ok ? { ok: true } : { ok: false, error: pgErrorMessage(error) };
            }

            const { data, error } = await client
                .from("franchise_delivery_config")
                .insert(payload)
                .select("id")
                .single();

            const ok = get().wasCallSuccessful(
                "upsertDeliveryConfig.insert",
                () => {
                    if (data?.id) {
                        set((d) => {
                            d.deliveryRowId = data.id as number;
                        });
                    }
                },
                error,
            );
            return ok ? { ok: true } : { ok: false, error: pgErrorMessage(error) };
        },

        upsertBulkDiscount: async (franchiseId, payload) => {
            if (payload.franchise_id !== franchiseId) {
                return { ok: false, error: "Franchise mismatch" };
            }
            const client = LocationStore.getState().supabaseClient;
            const exists = get().bulkRowExists;

            if (exists) {
                const { error } = await client
                    .from("franchise_catering_bulk_discounting")
                    .update({
                        maximum_percent_off: payload.maximum_percent_off,
                        steepness: payload.steepness,
                        midpoint: payload.midpoint,
                        is_active: payload.is_active ?? true,
                    })
                    .eq("franchise_id", franchiseId);

                const ok = get().wasCallSuccessful(
                    "upsertBulkDiscount.update",
                    () => {},
                    error,
                );
                return ok ? { ok: true } : { ok: false, error: pgErrorMessage(error) };
            }

            const { error: insertError } = await client
                .from("franchise_catering_bulk_discounting")
                .insert({
                    ...payload,
                    is_active: payload.is_active ?? true,
                });

            if (!insertError) {
                get().wasCallSuccessful(
                    "upsertBulkDiscount.insert",
                    () => {
                        set((d) => {
                            d.bulkRowExists = true;
                        });
                    },
                    null,
                );
                return { ok: true };
            }

            /* Row may have appeared (race) or unique on franchise_id — fall back to update. */
            if (insertError.code === "23505" || insertError.message?.includes("duplicate")) {
                const { error: updateErr } = await client
                    .from("franchise_catering_bulk_discounting")
                    .update({
                        maximum_percent_off: payload.maximum_percent_off,
                        steepness: payload.steepness,
                        midpoint: payload.midpoint,
                        is_active: payload.is_active ?? true,
                    })
                    .eq("franchise_id", franchiseId);

                const ok = get().wasCallSuccessful(
                    "upsertBulkDiscount.insertFallbackUpdate",
                    () => {
                        set((d) => {
                            d.bulkRowExists = true;
                        });
                    },
                    updateErr,
                );
                return ok
                    ? { ok: true }
                    : { ok: false, error: pgErrorMessage(updateErr) };
            }

            get().wasCallSuccessful(
                "upsertBulkDiscount.insert",
                () => {},
                insertError,
            );
            return { ok: false, error: pgErrorMessage(insertError) };
        },

        deleteBulkDiscount: async (franchiseId) => {
            const client = LocationStore.getState().supabaseClient;
            const { error } = await client
                .from("franchise_catering_bulk_discounting")
                .delete()
                .eq("franchise_id", franchiseId);

            const ok = get().wasCallSuccessful(
                "deleteBulkDiscount",
                () => {
                    set((d) => {
                        d.bulkRowExists = false;
                    });
                },
                error,
            );
            return ok ? { ok: true } : { ok: false, error: pgErrorMessage(error) };
        },

        patchCateringDoesCater: async (franchiseId, doesCater) => {
            const client = LocationStore.getState().supabaseClient;
            const rowId = get().cateringRowId;

            if (rowId != null) {
                const { error } = await client
                    .from("franchise_catering_config")
                    .update({ does_cater: doesCater })
                    .eq("id", rowId);

                const ok = get().wasCallSuccessful(
                    "patchCateringDoesCater.update",
                    () => {},
                    error,
                );
                return ok
                    ? { ok: true, mode: "updated" }
                    : { ok: false, error: pgErrorMessage(error) };
            }

            if (!doesCater) {
                return { ok: true, mode: "noop" };
            }

            const { data, error } = await client
                .from("franchise_catering_config")
                .insert({
                    franchise_id: franchiseId,
                    does_cater: true,
                    minimum_notice_hours: 48,
                    minimum_people_required: null,
                    minimum_price: null,
                })
                .select("id")
                .single();

            const ok = get().wasCallSuccessful(
                "patchCateringDoesCater.insert",
                () => {
                    if (data?.id) {
                        set((d) => {
                            d.cateringRowId = data.id as number;
                        });
                    }
                },
                error,
            );
            return ok
                ? { ok: true, mode: "inserted_defaults" }
                : { ok: false, error: pgErrorMessage(error) };
        },

        patchDeliveryDoesDeliver: async (franchiseId, doesDeliver) => {
            const client = LocationStore.getState().supabaseClient;
            const rowId = get().deliveryRowId;

            if (rowId != null) {
                const { error } = await client
                    .from("franchise_delivery_config")
                    .update({ does_deliver: doesDeliver })
                    .eq("id", rowId);

                const ok = get().wasCallSuccessful(
                    "patchDeliveryDoesDeliver.update",
                    () => {},
                    error,
                );
                return ok
                    ? { ok: true, mode: "updated" }
                    : { ok: false, error: pgErrorMessage(error) };
            }

            if (!doesDeliver) {
                return { ok: true, mode: "noop" };
            }

            const { data, error } = await client
                .from("franchise_delivery_config")
                .insert({
                    franchise_id: franchiseId,
                    does_deliver: true,
                    delivery_fee: null,
                    max_delivery_radius_miles: null,
                    dollars_per_mile: null,
                })
                .select("id")
                .single();

            const ok = get().wasCallSuccessful(
                "patchDeliveryDoesDeliver.insert",
                () => {
                    if (data?.id) {
                        set((d) => {
                            d.deliveryRowId = data.id as number;
                        });
                    }
                },
                error,
            );
            return ok
                ? { ok: true, mode: "inserted_defaults" }
                : { ok: false, error: pgErrorMessage(error) };
        },

        setBulkDiscountIsActive: async (franchiseId, isActive) => {
            const client = LocationStore.getState().supabaseClient;
            const exists = get().bulkRowExists;

            if (exists) {
                const { error } = await client
                    .from("franchise_catering_bulk_discounting")
                    .update({ is_active: isActive })
                    .eq("franchise_id", franchiseId);

                const ok = get().wasCallSuccessful(
                    "setBulkDiscountIsActive.update",
                    () => {},
                    error,
                );
                return ok
                    ? { ok: true, mode: "updated" }
                    : { ok: false, error: pgErrorMessage(error) };
            }

            if (!isActive) {
                return { ok: true, mode: "noop" };
            }

            const insertWhenMissing = getDefaultBulkInsertValues();
            if (!insertWhenMissing) {
                return {
                    ok: false,
                    error: "Could not build default volume discount settings.",
                };
            }

            const { error: insertError } = await client
                .from("franchise_catering_bulk_discounting")
                .insert({
                    franchise_id: franchiseId,
                    maximum_percent_off: insertWhenMissing.maximum_percent_off,
                    steepness: insertWhenMissing.steepness,
                    midpoint: insertWhenMissing.midpoint,
                    is_active: true,
                });

            if (!insertError) {
                get().wasCallSuccessful(
                    "setBulkDiscountIsActive.insert",
                    () => {
                        set((d) => {
                            d.bulkRowExists = true;
                        });
                    },
                    null,
                );
                return { ok: true, mode: "inserted_defaults" };
            }

            if (
                insertError.code === "23505" ||
                insertError.message?.includes("duplicate")
            ) {
                const { error: updateErr } = await client
                    .from("franchise_catering_bulk_discounting")
                    .update({ is_active: true })
                    .eq("franchise_id", franchiseId);

                const ok = get().wasCallSuccessful(
                    "setBulkDiscountIsActive.insertFallback",
                    () => {
                        set((d) => {
                            d.bulkRowExists = true;
                        });
                    },
                    updateErr,
                );
                return ok
                    ? { ok: true, mode: "updated" }
                    : { ok: false, error: pgErrorMessage(updateErr) };
            }

            get().wasCallSuccessful(
                "setBulkDiscountIsActive.insert",
                () => {},
                insertError,
            );
            return { ok: false, error: pgErrorMessage(insertError) };
        },
    })),
);

export const useCateringSettingsStore = () => CateringSettingsStore;

export default CateringSettingsStore;
