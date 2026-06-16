import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { LocationStore } from "@zorgo";
import {
    getFranchiseFeatureConfig,
    upsertFranchiseFeatureConfig,
    deleteFranchiseFeatureConfig,
    type FranchiseFeatureConfig,
} from "@zorgo/universal/franchiseFeatureConfigs";
import { solveMidpointAndSteepness } from "@/lib/catering/logisticBulkDiscount";

export type CateringSettingsLoadData = {
    catering: FranchiseFeatureConfig<"catering"> | null;
    delivery: FranchiseFeatureConfig<"delivery"> | null;
    bulk: FranchiseFeatureConfig<"catering_bulk_discount"> | null;
};

export type CateringSettingsOpResult =
    | { ok: true }
    | { ok: false; error: string };

export type ToggleConfigResult =
    | { ok: true; mode: "noop" | "updated" | "inserted_defaults" }
    | { ok: false; error: string };

interface CateringSettingsState {
    cateringConfig: FranchiseFeatureConfig<"catering"> | null;
    deliveryConfig: FranchiseFeatureConfig<"delivery"> | null;
    bulkConfig: FranchiseFeatureConfig<"catering_bulk_discount"> | null;

    loadAll: (
        franchiseId: number,
    ) => Promise<
        { ok: true; data: CateringSettingsLoadData } | { ok: false; error: string }
    >;

    upsertCateringConfig: (
        franchiseId: number,
        payload: FranchiseFeatureConfig<"catering">,
    ) => Promise<CateringSettingsOpResult>;

    upsertDeliveryConfig: (
        franchiseId: number,
        payload: FranchiseFeatureConfig<"delivery">,
    ) => Promise<CateringSettingsOpResult>;

    upsertBulkDiscount: (
        franchiseId: number,
        payload: FranchiseFeatureConfig<"catering_bulk_discount">,
    ) => Promise<CateringSettingsOpResult>;

    deleteBulkDiscount: (franchiseId: number) => Promise<CateringSettingsOpResult>;

    patchCateringDoesCater: (
        franchiseId: number,
        doesCater: boolean,
    ) => Promise<ToggleConfigResult>;

    patchDeliveryDoesDeliver: (
        franchiseId: number,
        doesDeliver: boolean,
    ) => Promise<ToggleConfigResult>;

    setBulkDiscountIsActive: (
        franchiseId: number,
        isActive: boolean,
    ) => Promise<ToggleConfigResult>;
}

function getDefaultBulkInsertValues() {
    const maximum_percent_off = 0.25;
    const solved = solveMidpointAndSteepness({
        m: 1 - maximum_percent_off,
        nStart: 20,
        nEnd: 80,
    });
    if (!solved) return null;
    return { maximum_percent_off, steepness: solved.r, midpoint: Math.round(solved.t) };
}

const CateringSettingsStore = create<CateringSettingsState>()(
    immer((_set, get) => ({
        cateringConfig: null,
        deliveryConfig: null,
        bulkConfig: null,

        loadAll: async (franchiseId) => {
            const client = LocationStore.getState().supabaseClient;
            try {
                const [catering, delivery, bulk] = await Promise.all([
                    getFranchiseFeatureConfig(client, franchiseId, "catering"),
                    getFranchiseFeatureConfig(client, franchiseId, "delivery"),
                    getFranchiseFeatureConfig(client, franchiseId, "catering_bulk_discount"),
                ]);
                _set((draft) => {
                    draft.cateringConfig = catering;
                    draft.deliveryConfig = delivery;
                    draft.bulkConfig = bulk;
                });
                return { ok: true as const, data: { catering, delivery, bulk } };
            } catch (e) {
                return { ok: false as const, error: String(e) };
            }
        },

        upsertCateringConfig: async (franchiseId, payload) => {
            const client = LocationStore.getState().supabaseClient;
            try {
                await upsertFranchiseFeatureConfig(client, franchiseId, "catering", payload);
                _set((d) => { d.cateringConfig = payload; });
                return { ok: true };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        upsertDeliveryConfig: async (franchiseId, payload) => {
            const client = LocationStore.getState().supabaseClient;
            try {
                await upsertFranchiseFeatureConfig(client, franchiseId, "delivery", payload);
                _set((d) => { d.deliveryConfig = payload; });
                return { ok: true };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        upsertBulkDiscount: async (franchiseId, payload) => {
            const client = LocationStore.getState().supabaseClient;
            try {
                await upsertFranchiseFeatureConfig(client, franchiseId, "catering_bulk_discount", payload);
                _set((d) => { d.bulkConfig = payload; });
                return { ok: true };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        deleteBulkDiscount: async (franchiseId) => {
            const client = LocationStore.getState().supabaseClient;
            try {
                await deleteFranchiseFeatureConfig(client, franchiseId, "catering_bulk_discount");
                _set((d) => { d.bulkConfig = null; });
                return { ok: true };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        patchCateringDoesCater: async (franchiseId, doesCater) => {
            const current = get().cateringConfig;
            if (!doesCater && !current) return { ok: true, mode: "noop" };

            const isInsert = !current;
            const merged: FranchiseFeatureConfig<"catering"> = {
                ...current,
                does_cater: doesCater,
                ...(isInsert && { minimum_notice_hours: 48 }),
            };

            const client = LocationStore.getState().supabaseClient;
            try {
                await upsertFranchiseFeatureConfig(client, franchiseId, "catering", merged);
                _set((d) => { d.cateringConfig = merged; });
                return { ok: true, mode: isInsert ? "inserted_defaults" : "updated" };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        patchDeliveryDoesDeliver: async (franchiseId, doesDeliver) => {
            const current = get().deliveryConfig;
            if (!doesDeliver && !current) return { ok: true, mode: "noop" };

            const isInsert = !current;
            const merged: FranchiseFeatureConfig<"delivery"> = { ...current, does_deliver: doesDeliver };

            const client = LocationStore.getState().supabaseClient;
            try {
                await upsertFranchiseFeatureConfig(client, franchiseId, "delivery", merged);
                _set((d) => { d.deliveryConfig = merged; });
                return { ok: true, mode: isInsert ? "inserted_defaults" : "updated" };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        setBulkDiscountIsActive: async (franchiseId, isActive) => {
            const current = get().bulkConfig;
            if (!isActive && !current) return { ok: true, mode: "noop" };

            let config: FranchiseFeatureConfig<"catering_bulk_discount">;
            let isInsert = false;

            if (!current) {
                const defaults = getDefaultBulkInsertValues();
                if (!defaults) return { ok: false, error: "Could not build default volume discount settings." };
                config = { ...defaults, is_active: true };
                isInsert = true;
            } else {
                config = { ...current, is_active: isActive };
            }

            const client = LocationStore.getState().supabaseClient;
            try {
                await upsertFranchiseFeatureConfig(client, franchiseId, "catering_bulk_discount", config);
                _set((d) => { d.bulkConfig = config; });
                return { ok: true, mode: isInsert ? "inserted_defaults" : "updated" };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },
    })),
);

export const useCateringSettingsStore = () => CateringSettingsStore;

export default CateringSettingsStore;
