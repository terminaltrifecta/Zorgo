import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { apiFetch, getToken } from "../utils/api";
import { supabase } from "../utils/supabase";
import { API_BASE_URL } from "../constants";
import type { Lead, SalesBlock } from "../lib/sales/salesUtils";

const PAGE_SIZE = 50;

interface SalesState {
	leads: Record<string, Lead>;  // keyed by lead.id
	total: number;
	page: number;
	pageSize: number;
	loading: Record<string, boolean>;  // keyed by place_id
	error: Record<string, string | null>;  // keyed by place_id
	recordsLoading: boolean;

	// Blocks currently visible on the map — a viewport-sized set of H3 cells,
	// not the whole territory. No pagination: unlike `leads` (which can span
	// thousands of researched rows), a visible viewport is at most a few dozen
	// blocks, so keeping the full set in memory is cheap and pagination would
	// just add state to keep in sync with map panning/zooming.
	blocks: Record<string, SalesBlock>;  // keyed by block.id (H3 cell string)

	queueResearch: (place_id: string, name: string, address: string, lat?: number | null, lng?: number | null) => Promise<string>;
	updateLead: (id: string, patch: Partial<Lead>) => Promise<void>;
	deleteLeads: (ids: string[]) => Promise<void>;
	initialize: (page?: number) => Promise<void>;
	findByPlaceId: (place_id: string) => Lead | undefined;
	loadBlocks: (cellIds: string[]) => Promise<void>;
	subscribeUser: (userId: string) => void;
	clear: () => void;
}

let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

const SalesStore = create<SalesState>()(
	devtools(
		immer((set, get) => ({
			leads: {},
			blocks: {},
			total: 0,
			page: 1,
			pageSize: PAGE_SIZE,
			loading: {},
			error: {},
			recordsLoading: false,

			queueResearch: async (place_id, name, address, lat, lng) => {
				set((state) => {
					state.loading[place_id] = true;
					state.error[place_id] = null;
				});

				try {
					const token = await getToken();
					const res = await fetch(`${API_BASE_URL}/agent/invoke/eligibility-research`, {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							...(token && { Authorization: `Bearer ${token}` }),
						},
						body: JSON.stringify({ targets: [{ place_id, name, address, lat: lat ?? undefined, lng: lng ?? undefined }] }),
					});

					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						throw new Error(body?.error || `HTTP ${res.status}`);
					}

					const { leadIds } = await res.json();
					const [leadId] = leadIds;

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
								// Optimistic stub only — the real batch_id (gateway x-request-id)
								// and any map fields arrive via the realtime UPDATE above.
								lat: lat ?? null,
								lng: lng ?? null,
								block_id: null,
								batch_id: '',
								franchise_id: null,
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

			subscribeUser: (userId) => {
				if (realtimeChannel) supabase.removeChannel(realtimeChannel);

				realtimeChannel = supabase
					.channel(`leads-changes:${userId}`)
					.on(
						"postgres_changes",
						{ event: "UPDATE", schema: "public", table: "leads" },
						(payload) => {
							const updated = payload.new as Lead;
							set((state) => {
								const lead = state.leads[updated.id];
								if (lead) Object.assign(lead, updated);
							});
						},
					)
					.on(
						"postgres_changes",
						{ event: "UPDATE", schema: "public", table: "sales_blocks" },
						(payload) => {
							const updated = payload.new as SalesBlock;
							set((state) => {
								const block = state.blocks[updated.id];
								if (block) Object.assign(block, updated);
							});
						},
					)
					.on(
						"postgres_changes",
						{ event: "INSERT", schema: "public", table: "sales_blocks" },
						(payload) => {
							const inserted = payload.new as SalesBlock;
							set((state) => { state.blocks[inserted.id] = inserted; });
						},
					)
					.subscribe();
			},

			initialize: async (page = 1) => {
				set((state) => { state.recordsLoading = true; });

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

			deleteLeads: async (ids) => {
				const prev = { ...get().leads };
				set((state) => { ids.forEach((id) => { delete state.leads[id]; }); });
				try {
					const token = await getToken();
					const res = await fetch(`${API_BASE_URL}/leads`, {
						method: "DELETE",
						headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
						body: JSON.stringify({ ids }),
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
				} catch {
					set((state) => { Object.assign(state.leads, prev); });
				}
			},

			findByPlaceId: (place_id) =>
				Object.values(get().leads).find((l) => l.place_id === place_id),

			loadBlocks: async (cellIds) => {
				if (cellIds.length === 0) return;
				try {
					const res = await apiFetch(`/sales-blocks?ids=${cellIds.join(",")}`);
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const { rows } = await res.json();
					set((state) => {
						for (const row of rows as SalesBlock[]) state.blocks[row.id] = row;
					});
				} catch (err) {
					console.error("[SalesStore] loadBlocks failed:", err);
				}
			},

			clear: () => {
				set((state) => {
					state.leads = {};
					state.blocks = {};
					state.loading = {};
					state.error = {};
					state.total = 0;
					state.page = 1;
				});
			},
		})),
		{ name: "SalesStore" },
	),
);

export default SalesStore;
