import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { apiFetch } from "../utils/api";
import { supabase } from "../utils/supabase";
import type { Lead, SalesBlock } from "../lib/sales/salesUtils";
import type { Place } from "../interfaces";

const PAGE_SIZE = 50;

// Mirrors the backend's route-local BlockPreview (sales.ts) — not shared, nothing else consumes it.
export type PreviewResponse = {
	blocks: {
		blockId: string;
		skipped: boolean;
		survivors: Place[];
		rejects: (Place & { reason: string })[];
		costEstimate: number;
	}[];
	totalCostEstimate: number;
};

function stripPreviewLeads(leads: Record<string, Lead>) {
	for (const [id, lead] of Object.entries(leads)) {
		if (lead.preview) delete leads[id];
	}
}

interface SalesState {
	leads: Record<string, Lead>;  // keyed by lead.id — paginated rows, block-fetched rows, and synthetic read-only location rows all merge in here
	pageIds: string[];  // ids of the current paginated page, in order
	total: number;
	page: number;
	pageSize: number;
	loading: Record<string, boolean>;  // keyed by place_id
	error: Record<string, string | null>;  // keyed by place_id
	recordsLoading: boolean;

	blocks: Record<string, SalesBlock>;  // keyed by block.id (H3 cell string)

	queueResearch: (place_id: string, name: string, address: string, lat?: number | null, lng?: number | null) => Promise<string>;
	updateLead: (id: string, patch: Partial<Lead>) => Promise<void>;
	bulkUpdateLeads: (ids: string[], patch: Partial<Lead>) => Promise<void>;
	deleteLeads: (ids: string[]) => Promise<void>;
	initialize: (page?: number) => Promise<void>;
	findByPlaceId: (place_id: string) => Lead | undefined;
	loadBlocks: (cellIds: string[]) => Promise<void>;
	loadLeadsForBlocks: (cellIds: string[]) => Promise<void>;
	runPreview: (blockIds: string[], force?: boolean) => Promise<PreviewResponse | null>;
	resetPreview: () => void;
	subscribeUser: (userId: string) => void;
	unsubscribe: () => void;
	clear: () => void;
}

let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

const SalesStore = create<SalesState>()(
	devtools(
		immer((set, get) => ({
			leads: {},
			pageIds: [],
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
					const res = await apiFetch("/sales/research", {
						method: "POST",
						body: JSON.stringify({ place_id, name, address, lat: lat ?? undefined, lng: lng ?? undefined }),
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
					const res = await apiFetch(`/sales/leads/${id}`, {
						method: "PATCH",
						body: JSON.stringify(patch),
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
				} catch {
					if (prev) set((state) => { state.leads[id] = prev; });
				}
			},

			bulkUpdateLeads: async (ids, patch) => {
				const prev: Record<string, Lead> = {};
				set((state) => {
					for (const id of ids) {
						if (state.leads[id]) {
							prev[id] = state.leads[id];
							Object.assign(state.leads[id], patch);
						}
					}
				});

				try {
					const res = await apiFetch("/sales/leads", {
						method: "PATCH",
						body: JSON.stringify({ ids, patch }),
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
				} catch {
					set((state) => { Object.assign(state.leads, prev); });
				}
			},

			subscribeUser: (userId) => {
				if (realtimeChannel) supabase.removeChannel(realtimeChannel);

				// "sales-leads" is a fixed, unscoped channel name — the background worker
				// broadcasts lead/block updates to it directly (not postgres_changes),
				// so every viewer gets them regardless of RLS or who's logged in.
				realtimeChannel = supabase
					.channel("sales-leads")
					.on("broadcast", { event: "lead-updated" }, (payload) => {
						const updated = payload.payload as Partial<Lead> & { id: string };
						set((state) => {
							const lead = state.leads[updated.id];
							if (lead) Object.assign(lead, updated);
						});
					})
					.on("broadcast", { event: "block-updated" }, (payload) => {
						const updated = payload.payload as Partial<SalesBlock> & { id: string };
						set((state) => {
							const block = state.blocks[updated.id];
							if (block) Object.assign(block, updated);
						});
					})
					.on(
						"postgres_changes",
						{ event: "INSERT", schema: "public", table: "leads" },
						(payload) => {
							const inserted = payload.new as Lead;
							set((state) => {
								const existing = state.leads[inserted.id];
								if (existing) Object.assign(existing, inserted);
								else state.leads[inserted.id] = inserted;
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
					.subscribe((status, err) => {
						console.log("[SalesStore] leads channel status:", status, err ?? "");
					});
			},

			unsubscribe: () => {
				if (realtimeChannel) {
					supabase.removeChannel(realtimeChannel);
					realtimeChannel = null;
				}
			},

			initialize: async (page = 1) => {
				set((state) => { state.recordsLoading = true; });

				try {
					const res = await apiFetch(`/sales/leads?page=${page}&pageSize=${PAGE_SIZE}`);
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const { rows, total } = await res.json();
					set((state) => {
						for (const l of rows as Lead[]) state.leads[l.id] = l;
						state.pageIds = (rows as Lead[]).map((l) => l.id);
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
					const res = await apiFetch("/sales/leads", {
						method: "DELETE",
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
				// The backend returns a row for every requested id (even empty ones),
				// so presence in `blocks` reliably means "already fetched" — skip those.
				const unfetched = cellIds.filter((id) => !(id in get().blocks));
				if (unfetched.length === 0) return;
				try {
					const res = await apiFetch(`/sales/blocks?ids=${unfetched.join(",")}`);
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const { rows } = await res.json();
					set((state) => {
						for (const row of rows as SalesBlock[]) state.blocks[row.id] = row;
					});
				} catch (err) {
					console.error("[SalesStore] loadBlocks failed:", err);
				}
			},

			loadLeadsForBlocks: async (cellIds) => {
				if (cellIds.length === 0) return;
				try {
					const res = await apiFetch(`/sales/leads?block=${cellIds.join(",")}`);
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const { rows } = await res.json();
					set((state) => {
						for (const l of rows as Lead[]) state.leads[l.id] = l;
					});
				} catch (err) {
					console.error("[SalesStore] loadLeadsForBlocks failed:", err);
				}
			},

			runPreview: async (blockIds, force = false) => {
				set((state) => { stripPreviewLeads(state.leads); });
				if (blockIds.length === 0) return null;

				try {
					const res = await apiFetch("/sales/preview", {
						method: "POST",
						body: JSON.stringify({ blockIds, force }),
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const data: PreviewResponse = await res.json();

					set((state) => {
						for (const block of data.blocks) {
							for (const survivor of block.survivors) {
								state.leads[`preview-${survivor.place_id}`] = {
									id: `preview-${survivor.place_id}`,
									place_id: survivor.place_id,
									name: survivor.name,
									address: survivor.address ?? "",
									pipeline_stage: "new",
									assigned_rep: null,
									run_status: null,
									score: null,
									metadata: null,
									researched_at: null,
									created_at: "",
									lat: survivor.lat,
									lng: survivor.lng,
									block_id: block.blockId,
									batch_id: "",
									franchise_id: null,
									preview: true,
								};
							}
						}
					});

					return data;
				} catch (err) {
					console.error("[SalesStore] runPreview failed:", err);
					return null;
				}
			},

			resetPreview: () => {
				set((state) => { stripPreviewLeads(state.leads); });
			},

			clear: () => {
				set((state) => {
					state.leads = {};
					state.pageIds = [];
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
