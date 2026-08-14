import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { LocationStore } from "@zorgo";
import {
    getFranchiseFeatureConfig,
    upsertFranchiseFeatureConfig,
    type FranchiseFeatureConfig,
} from "@zorgo/universal/franchiseFeatureConfigs";

export type CateringSettingsLoadData = {
    catering: FranchiseFeatureConfig<"catering"> | null;
    delivery: FranchiseFeatureConfig<"delivery"> | null;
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

    patchCateringDoesCater: (
        franchiseId: number,
        doesCater: boolean,
    ) => Promise<ToggleConfigResult>;

    patchDeliveryDoesDeliver: (
        franchiseId: number,
        doesDeliver: boolean,
    ) => Promise<ToggleConfigResult>;
}

const CateringSettingsStore = create<CateringSettingsState>()(
    immer((_set, get) => ({
        cateringConfig: null,
        deliveryConfig: null,

        loadAll: async (franchiseId) => {
            try {
                const [catering, delivery] = await Promise.all([
                    getFranchiseFeatureConfig(franchiseId, "catering"),
                    getFranchiseFeatureConfig(franchiseId, "delivery"),
                ]);
                _set((draft) => {
                    draft.cateringConfig = catering;
                    draft.deliveryConfig = delivery;
                });
                return { ok: true as const, data: { catering, delivery } };
            } catch (e) {
                return { ok: false as const, error: String(e) };
            }
        },

        upsertCateringConfig: async (franchiseId, payload) => {
            try {
                await upsertFranchiseFeatureConfig(franchiseId, "catering", payload);
                _set((d) => { d.cateringConfig = payload; });
                return { ok: true };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        upsertDeliveryConfig: async (franchiseId, payload) => {
            try {
                await upsertFranchiseFeatureConfig(franchiseId, "delivery", payload);
                _set((d) => { d.deliveryConfig = payload; });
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

            try {
                await upsertFranchiseFeatureConfig(franchiseId, "catering", merged);
                _set((d) => { d.cateringConfig = merged; });
                return { ok: true, mode: isInsert ? "inserted_defaults" : "updated" };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },

        // ponytail: delivery config is independent of catering now — this action and
        // the deliveryConfig slice state should move out of CateringSettingsStore into
        // their own store when the settings UI is split out.
        patchDeliveryDoesDeliver: async (franchiseId, doesDeliver) => {
            const current = get().deliveryConfig;
            if (!doesDeliver && !current) return { ok: true, mode: "noop" };

            const isInsert = !current;
            const merged: FranchiseFeatureConfig<"delivery"> = { ...current, does_deliver: doesDeliver };

            try {
                await upsertFranchiseFeatureConfig(franchiseId, "delivery", merged);
                _set((d) => { d.deliveryConfig = merged; });
                return { ok: true, mode: isInsert ? "inserted_defaults" : "updated" };
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        },
    })),
);

export const useCateringSettingsStore = () => CateringSettingsStore;

export default CateringSettingsStore;
