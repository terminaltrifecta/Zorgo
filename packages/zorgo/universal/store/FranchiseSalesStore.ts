import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { getToken } from "../utils/api";
import { supabase } from "../utils/supabase";
import { AGENT_URL, API_BASE_URL } from "../constants";
import type { Lead } from "../utils/salesUtils";

const PAGE_SIZE = 50;

interface FranchiseSalesState {
	leads: Record<string, Lead>;  // keyed by lead.id
	total: number;
	page: number;
	pageSize: number;
	loading: Record<string, boolean>;  // keyed by place_id
	error: Record<string, string | null>;  // keyed by place_id
	recordsLoading: boolean;

	queueResearch: (place_id: string, name: string, address: string) => Promise<string>;
	updateLead: (id: string, patch: Partial<Lead>) => Promise<void>;
	initialize: (page?: number) => Promise<void>;
	findByPlaceId: (place_id: string) => Lead | undefined;
	clear: () => void;
}

let realtimeSubscribed = false;

const FranchiseSalesStore = create<FranchiseSalesState>()(
	devtools(
		immer((set, get) => ({
			leads: {},
			total: 0,
			page: 1,
			pageSize: PAGE_SIZE,
			loading: {},
			error: {},
			recordsLoading: false,

			queueResearch: async (place_id, name, address) => {
				set((state) => {
					state.loading[place_id] = true;
					state.error[place_id] = null;
				});

				try {
					const token = await getToken();
					const res = await fetch(`${AGENT_URL}/invoke/eligibility-research`, {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							...(token && { Authorization: `Bearer ${token}` }),
						},
						body: JSON.stringify({ place_id, name, address }),
					});

					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						throw new Error(body?.error || `HTTP ${res.status}`);
					}

					const { leadId } = await res.json();

					set((state) => {
						// Optimistically stub the lead so the UI shows queued state immediately.
						// Loading clears via realtime when run_status becomes completed/failed.
						if (!state.leads[leadId]) {
							state.leads[leadId] = {
								id: leadId,
								place_id,
								name,
								address,
								pipeline_stage: 'new',
								assigned_rep: null,
								run_status: 'queued',
								score: null,
								metadata: null,
								researched_at: null,
								created_at: new Date().toISOString(),
							};
						} else {
							state.leads[leadId].run_status = 'queued';
						}
					});

					return leadId;
				} catch (err: any) {
					set((state) => {
						state.loading[place_id] = false;
						state.error[place_id] = err?.message ?? "Failed to queue research";
					});
					throw err;
				}
			},

			updateLead: async (id, patch) => {
				const prev = get().leads[id];
				set((state) => {
					if (state.leads[id]) Object.assign(state.leads[id], patch);
				});

				try {
					const token = await getToken();
					const res = await fetch(`${API_BASE_URL}/leads/${id}`, {
						method: "PATCH",
						headers: {
							"Content-Type": "application/json",
							...(token && { Authorization: `Bearer ${token}` }),
						},
						body: JSON.stringify(patch),
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
				} catch {
					if (prev) set((state) => { state.leads[id] = prev; });
				}
			},

			initialize: async (page = 1) => {
				set((state) => { state.recordsLoading = true; });

				// Wire realtime once — clears loading state when research finishes.
				if (!realtimeSubscribed) {
					realtimeSubscribed = true;
					supabase
						.channel('leads-changes')
						.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'leads' }, (payload) => {
							const lead = payload.new as Lead;
							set((state) => {
								state.leads[lead.id] = lead;
								if (lead.run_status === 'completed' || lead.run_status === 'failed') {
									delete state.loading[lead.place_id];
									if (lead.run_status === 'failed') {
										state.error[lead.place_id] = 'Research failed';
									}
								}
							});
						})
						.subscribe();
				}

				try {
					const token = await getToken();
					const res = await fetch(`${API_BASE_URL}/leads?page=${page}&pageSize=${PAGE_SIZE}`, {
						headers: token ? { Authorization: `Bearer ${token}` } : {},
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const { rows, total } = await res.json();
					set((state) => {
						state.leads = Object.fromEntries((rows as Lead[]).map((l) => [l.id, l]));
						state.total = total;
						state.page = page;
						state.recordsLoading = false;
					});
				} catch {
					set((state) => { state.recordsLoading = false; });
				}
			},

			findByPlaceId: (place_id) =>
				Object.values(get().leads).find((l) => l.place_id === place_id),

			clear: () => {
				set((state) => {
					state.leads = {};
					state.loading = {};
					state.error = {};
					state.total = 0;
					state.page = 1;
				});
			},
		})),
		{ name: "FranchiseSalesStore" },
	),
);

export default FranchiseSalesStore;
