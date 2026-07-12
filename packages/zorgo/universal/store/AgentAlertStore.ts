import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import type {
	AlertPage,
	AlertResponsePath,
	AgentAlertStatus,
	AgentAlertChannel,
	AgentAlertSeverity,
} from "../agentSchemas";
import { API_BASE_URL } from "../constants";

export interface AgentAlert {
	id: string;
	franchise_id: number;
	location_id: number | null;
	skill_id: string;
	channel: AgentAlertChannel;
	severity: AgentAlertSeverity;
	alert_page: AlertPage;
	skill_data: Record<string, unknown>;
	status: AgentAlertStatus;
	expires_at: string | null;
	created_at: string;
}

interface AlertFilters {
	franchiseId: number;
	locationId?: number;
	channel?: AgentAlertChannel;
}

interface AgentAlertState {
	alerts: AgentAlert[];
	loading: boolean;
	error: string | null;
	channel: RealtimeChannel | null;
	filters: AlertFilters | null;

	fetchAlerts: (
		franchiseId: number,
		locationId?: number,
		channel?: AgentAlertChannel,
	) => Promise<void>;

	subscribe: (
		franchiseId: number,
		locationId?: number,
		channel?: AgentAlertChannel,
	) => void;
	subscribeUser: (userId: string) => void;
	unsubscribe: () => void;

	respond: (
		alertId: string,
		responsePath: AlertResponsePath
	) => Promise<void>;
	dismiss: (
		alertId: string,
		reason?: string,
	) => Promise<void>;

	markSeen: (alertId: string) => Promise<void>;
}

function alertMatchesFilters(alert: AgentAlert, filters: AlertFilters): boolean {
	if (filters.locationId) {
		if (alert.location_id !== null && alert.location_id !== filters.locationId) {
			return false;
		}
	}

	if (filters.channel) {
		if (alert.channel !== filters.channel && alert.channel !== "both") {
			return false;
		}
	}

	return true;
}

const useAgentAlertStore = create<AgentAlertState>()(
	devtools(
		(set, get) => ({
		alerts: [],
		loading: false,
		error: null,
		channel: null,
		filters: null,

		fetchAlerts: async (franchiseId, locationId, channel) => {
				console.log("[AgentAlertStore] fetchAlerts called:", { franchiseId, locationId, channel });
				set({
					loading: true,
					error: null,
					filters: { franchiseId, locationId, channel },
				});

				let query = supabase.from("agent_alerts")
					.select("*")
					.eq("franchise_id", franchiseId)
					.in("status", ["pending", "seen"])
					.order("created_at", { ascending: false });

				if (locationId) {
					query = query.or(
						`location_id.eq.${locationId},location_id.is.null`,
					);
				}

				if (channel) {
					query = query.or(`channel.eq.${channel},channel.eq.both`);
				}

				const { data, error } = await query;
				console.log("[AgentAlertStore] fetchAlerts result:", { rows: data?.length, error });

				if (error) {
					set({ loading: false, error: error.message });
					return;
				}

				set({ alerts: data ?? [], loading: false });
			},

			subscribe: (franchiseId, locationId, channel) => {
				const existing = get().channel;
				if (existing) {
					supabase.removeChannel(existing);
				}

				const filters: AlertFilters = { franchiseId, locationId, channel };
				set({ filters });

				const ch = supabase.channel(`agent-alerts:${franchiseId}`)
					.on("broadcast", { event: "new-alert" }, (payload) => {
						const alert = payload.payload as AgentAlert;
						const currentFilters = get().filters;

						if (currentFilters && !alertMatchesFilters(alert, currentFilters)) {
							return;
						}

						set((state) => ({
							alerts: [alert, ...state.alerts],
						}));
					})
					.subscribe();

				set({ channel: ch });
			},

			subscribeUser: (userId) => {
				const existing = get().channel;
				if (existing) supabase.removeChannel(existing);

				const ch = supabase
					.channel(`agent-user:${userId}`)
					.on("broadcast", { event: "new-alert" }, (payload) => {
						console.log("[AgentAlertStore] broadcast received:", payload);
						const alert = payload.payload as AgentAlert;
						if (alert.channel !== "dev_portal") {
							console.log("[AgentAlertStore] broadcast ignored (channel mismatch):", alert.channel);
							return;
						}
						set((state) => ({ alerts: [alert, ...state.alerts] }));
					})
					.subscribe((status, err) => {
						console.log("[AgentAlertStore] subscribeUser status:", status, err ?? "");
					});

				set({ channel: ch });
			},

			unsubscribe: () => {
				const ch = get().channel;
				if (ch) {
					supabase.removeChannel(ch);
					set({ channel: null, filters: null });
				}
			},

			respond: async (alertId, responsePath) => {
				const res = await fetch(
					`${API_BASE_URL}/alerts/${alertId}/respond`,
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ responsePath }),
					},
				);

				if (!res.ok) {
					const body = await res.json().catch(() => ({}));
					throw new Error(body.error ?? "Failed to respond to alert");
				}

				set((state) => ({
					alerts: state.alerts.map((alert) =>
						alert.id === alertId
							? { ...alert, status: "responded" as const }
							: alert,
					),
				}));
			},

			dismiss: async (alertId, reason) => {
				const res = await fetch(
					`${API_BASE_URL}/alerts/${alertId}/dismiss`,
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ reason }),
					},
				);

				if (!res.ok) {
					const body = await res.json().catch(() => ({}));
					throw new Error(body.error ?? "Failed to dismiss alert");
				}

				set((state) => ({
					alerts: state.alerts.map((alert) =>
						alert.id === alertId
							? { ...alert, status: "dismissed" as const }
							: alert,
					),
				}));
			},

			markSeen: async (alertId) => {
				const { error } = await supabase
					.from("agent_alerts")
					.update({ status: "seen" })
					.eq("id", alertId)
					.eq("status", "pending");

				if (error) {
					console.error("[AgentAlertStore] Failed to mark seen:", error.message);
					return;
				}

				set((state) => ({
					alerts: state.alerts.map((alert) =>
						alert.id === alertId
							? { ...alert, status: "seen" as const }
							: alert,
					),
				}));
			},
		}),
		{ name: "AgentAlertStore" },
	),
);

export default useAgentAlertStore;
