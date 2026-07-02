import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { getToken } from "../utils/api";
import { FranchiseEligibilitySchema, computeScore, type FranchiseEligibility, type LeadStatus, getFranchiseRequests } from "../utils/salesUtils";
import { SALES_API_URL } from "../constants";

export type SalesRecord = FranchiseEligibility & {
	id?: number;
	place_id: string;
	name: string;
	address: string;
	status: LeadStatus;
	meeting_at: string | null;
	drive_seconds: number | null;
	fetched_at: Date;
};

interface FranchiseSalesState {
	records: Record<string, SalesRecord>;
	loading: Record<string, boolean>;
	error: Record<string, string | null>;
	recordsLoading: boolean;

	// force re-runs the assessment even if the lead is already loaded (refine-in-place).
	assess: (place_id: string, name: string, address: string, force?: boolean) => Promise<void>;
	setStatus: (id: number, status: LeadStatus, meeting_at: string | null) => Promise<void>;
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

			assess: async (place_id, name, address, force = false) => {
				if (!force && get().records[place_id]) return;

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
					const { id, status, meeting_at, drive_seconds, ...rest } = json;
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
							status: (status as LeadStatus) ?? "researched",
							meeting_at: meeting_at ?? null,
							drive_seconds: drive_seconds ?? null,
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

			setStatus: async (id, status, meeting_at) => {
				// optimistic: reflect immediately, then persist via the service (service-role write).
				const apply = (s: LeadStatus, m: string | null) =>
					set((state) => {
						for (const rec of Object.values(state.records)) {
							if (rec.id === id) {
								rec.status = s;
								rec.meeting_at = m;
							}
						}
					});

				const prev = Object.values(get().records).find((r) => r.id === id);
				apply(status, meeting_at);

				try {
					const token = await getToken();
					const res = await fetch(`${SALES_API_URL}/eligibility/${id}`, {
						method: "PATCH",
						headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
						body: JSON.stringify({ status, meeting_at }),
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const data = await res.json();
					apply(data.status, data.meeting_at ?? null);
				} catch {
					if (prev) apply(prev.status, prev.meeting_at); // roll back on failure
				}
			},

			initialize: async () => {
				set((state) => { state.recordsLoading = true; });
				try {
					const queries = await getFranchiseRequests();
					set((state) => {
						for (const q of queries) {
							if (!q.metadata) continue;
							// Key by place_id so a live re-assessment lands on the same entry
							// (legacy rows without one fall back to their id).
							const key = q.place_id ?? q.id.toString();
							if (state.records[key]) continue;
							state.records[key] = {
								...q.metadata,
								id: q.id,
								place_id: key,
								name: q.franchise_name ?? "",
								address: "",
								status: q.status,
								meeting_at: q.meeting_at,
								drive_seconds: q.drive_seconds,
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
