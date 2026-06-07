import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { FranchiseEligibilitySchema, type FranchiseEligibility, type FranchiseEligibilityQuery, getFranchiseRequests } from "../utils/salesUtils";
import { getAuthHeaders } from "../utils/misc";
import { SALES_API_URL } from "../constants";

export type SalesRecord = FranchiseEligibility & {
	place_id: string;
	name: string;
	address: string;
	fetched_at: Date;
};

interface FranchiseSalesState {
	records: Record<string, SalesRecord>;
	loading: Record<string, boolean>;
	error: Record<string, string | null>;
	queries: FranchiseEligibilityQuery[];
	queriesLoading: boolean;

	// Cache-first: no-ops if place_id already in records. Posts { place_id } to
	// SALES_API_URL/eligibility with auth JWT, parses with FranchiseEligibilitySchema,
	// stores with name/address/fetched_at envelope.
	assess: (place_id: string, name: string, address: string) => Promise<void>;

	// Fetches top 200 rows from acquisition.franchise_eligibility_queries via supabase,
	// stores in queries for the table view.
	initialize: () => Promise<void>;

	clear: () => void;
}

const FranchiseSalesStore = create<FranchiseSalesState>()(
	devtools(
		immer((set, get) => ({
			records: {},
			loading: {},
			error: {},
			queries: [],
			queriesLoading: false,

			assess: async (place_id, name, address) => {
				if (get().records[place_id]) return;

				set((state) => {
					state.loading[place_id] = true;
					state.error[place_id] = null;
				});

				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${SALES_API_URL}/eligibility`, {
						method: "POST",
						headers,
						body: JSON.stringify({ place_id }),
					});

					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						throw new Error(body?.error || `HTTP ${res.status}`);
					}

					const json = await res.json();
					const eligibility = FranchiseEligibilitySchema.parse(json);

					set((state) => {
						state.records[place_id] = {
							...eligibility,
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
				set((state) => { state.queriesLoading = true; });
				try {
					const queries = await getFranchiseRequests();
					set((state) => {
						state.queries = queries;
						state.queriesLoading = false;
					});
				} catch {
					set((state) => { state.queriesLoading = false; });
				}
			},

			clear: () => {
				set((state) => {
					state.records = {};
					state.loading = {};
					state.error = {};
					state.queries = [];
				});
			},
		})),
		{ name: "FranchiseSalesStore" },
	),
);

export default FranchiseSalesStore;
