import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { FranchiseEligibilitySchema, computeScore, type FranchiseEligibility, getFranchiseRequests } from "../utils/salesUtils";
import { getToken } from "../utils/api";
import { SALES_API_URL } from "../constants";

export type SalesRecord = FranchiseEligibility & {
	id?: number;
	place_id: string;
	name: string;
	address: string;
	fetched_at: Date;
};

interface FranchiseSalesState {
	records: Record<string, SalesRecord>;
	loading: Record<string, boolean>;
	error: Record<string, string | null>;
	recordsLoading: boolean;

	assess: (place_id: string, name: string, address: string) => Promise<void>;
	initialize: () => Promise<void>;
	clear: () => void;
}

const FranchiseSalesStore = create<FranchiseSalesState>()(
	devtools(
		immer((set, get) => ({
			records: {},
			loading: {},
			error: {},
			recordsLoading: false,

			assess: async (place_id, name, address) => {
				if (get().records[place_id]) return;

				set((state) => {
					state.loading[place_id] = true;
					state.error[place_id] = null;
				});

				try {
					const token = await getToken();
					const res = await fetch(`${SALES_API_URL}/eligibility`, {
						method: "POST",
						headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
						body: JSON.stringify({ place_id }),
					});

					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						throw new Error(body?.error || `HTTP ${res.status}`);
					}

					const json = await res.json();
					const { id, ...rest } = json;
					// parse() strips the computed score (not part of the LLM schema), so re-derive it from factors.
					const parsed = FranchiseEligibilitySchema.parse(rest);
					const eligibility: FranchiseEligibility = { ...parsed, score: computeScore(parsed.factors) };

					set((state) => {
						state.records[place_id] = {
							...eligibility,
							id: id ?? undefined,
							place_id,
							name,
							address,
							fetched_at: new Date(),
						};
						state.loading[place_id] = false;
					});
				} catch (err: any) {
					set((state) => {
						state.error[place_id] = err?.message ?? "Failed to assess";
						state.loading[place_id] = false;
					});
				}
			},

			initialize: async () => {
				set((state) => { state.recordsLoading = true; });
				try {
					const queries = await getFranchiseRequests();
					set((state) => {
						for (const q of queries) {
							const key = q.id.toString();
							if (state.records[key]) continue;
							if (!q.metadata) continue;
							state.records[key] = {
								...q.metadata,
								id: q.id,
								place_id: key,
								name: q.franchise_name ?? "",
								address: "",
								fetched_at: new Date(q.created_at),
							};
						}
						state.recordsLoading = false;
					});
				} catch {
					set((state) => { state.recordsLoading = false; });
				}
			},

			clear: () => {
				set((state) => {
					state.records = {};
					state.loading = {};
					state.error = {};
				});
			},
		})),
		{ name: "FranchiseSalesStore" },
	),
);

export default FranchiseSalesStore;
