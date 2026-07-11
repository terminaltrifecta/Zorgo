import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "../utils/supabase";
import { AgentSkillMetadata } from "../agentRegistry";
import { API_BASE_URL } from "../constants";

export interface SkillConfig {
	franchise_id: number;
	skill_id: string;
	enabled: boolean;
	config: Record<string, unknown>;
	updated_at: string;
}

interface AgentSkillConfigState {
	configs: SkillConfig[];
	registry: AgentSkillMetadata[];
	loading: boolean;
	loadingRegistry: boolean;
	error: string | null;

	initialize: (franchiseId: number) => Promise<void>;
	fetchConfigs: (franchiseId: number) => Promise<void>;
	fetchRegistry: () => Promise<void>;

	enableSkill: (franchiseId: number, skillId: string) => Promise<void>;
	disableSkill: (franchiseId: number, skillId: string) => Promise<void>;

	updateSkillConfig: (
		franchiseId: number,
		skillId: string,
		config: Record<string, unknown>,
	) => Promise<void>;
}

const useAgentSkillConfigStore = create<AgentSkillConfigState>()(
	devtools(
		(set, get) => ({
		configs: [],
		registry: [],
		loading: false,
		loadingRegistry: false,
		error: null,

		initialize: async (franchiseId) => {
				set({ loading: true, error: null });
				try {
					await get().fetchConfigs(franchiseId);
					await get().fetchRegistry();
					set({ loading: false });
				} catch (err: any) {
					console.error("[AgentSkillConfigStore] initialize failed:", err.message);
					set({ loading: false, error: err.message });
				}
			},

			fetchConfigs: async (franchiseId) => {
				set({ loading: true, error: null });

				const { data, error } = await supabase
					.from("agent_skill_config")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) {
					set({ loading: false, error: error.message });
					return;
				}

				set({ configs: data ?? [], loading: false });
			},

			fetchRegistry: async () => {
				set({ loadingRegistry: true });
				try {
					const res = await fetch(`${API_BASE_URL}/alerts/registry`);
					if (!res.ok) throw new Error("Failed to fetch skill registry");
					const data = await res.json();
					set({ registry: data, loadingRegistry: false });
				} catch (err: any) {
					console.error("[AgentSkillConfigStore] fetchRegistry failed:", err.message);
					set({ loadingRegistry: false });
				}
			},

			enableSkill: async (franchiseId, skillId) => {
				const { error } = await supabase
					.from("agent_skill_config")
					.upsert(
						{
							franchise_id: franchiseId,
							skill_id: skillId,
							enabled: true,
							updated_at: new Date().toISOString(),
						},
						{ onConflict: "franchise_id,skill_id" },
					);

				if (error) {
					console.error("[AgentSkillConfigStore] Failed to enable skill:", error.message);
					return;
				}

				set((state) => {
					const exists = state.configs.some(
						(c) => c.franchise_id === franchiseId && c.skill_id === skillId,
					);
					if (exists) {
						return {
							configs: state.configs.map((c) =>
								c.franchise_id === franchiseId && c.skill_id === skillId
									? { ...c, enabled: true }
									: c,
							),
						};
					}
					return {
						configs: [
							...state.configs,
							{
								franchise_id: franchiseId,
								skill_id: skillId,
								enabled: true,
								config: {},
								updated_at: new Date().toISOString(),
							},
						],
					};
				});
			},

			disableSkill: async (franchiseId, skillId) => {
				const { error } = await supabase
					.from("agent_skill_config")
					.upsert(
						{
							franchise_id: franchiseId,
							skill_id: skillId,
							enabled: false,
							updated_at: new Date().toISOString(),
						},
						{ onConflict: "franchise_id,skill_id" },
					);

				if (error) {
					console.error("[AgentSkillConfigStore] Failed to disable skill:", error.message);
					return;
				}

				set((state) => ({
					configs: state.configs.map((c) =>
						c.franchise_id === franchiseId && c.skill_id === skillId
							? { ...c, enabled: false }
							: c,
					),
				}));
			},

			updateSkillConfig: async (franchiseId, skillId, config) => {
				const { error } = await supabase
					.from("agent_skill_config")
					.upsert(
						{
							franchise_id: franchiseId,
							skill_id: skillId,
							enabled: true,
							config,
							updated_at: new Date().toISOString(),
						},
						{ onConflict: "franchise_id,skill_id" },
					);

				if (error) {
					console.error("[AgentSkillConfigStore] Failed to update config:", error.message);
					return;
				}

				set((state) => ({
					configs: state.configs.map((c) =>
						c.franchise_id === franchiseId && c.skill_id === skillId
							? { ...c, config }
							: c,
					),
				}));
			},
		}),
		{ name: "AgentSkillConfigStore" },
	),
);

export default useAgentSkillConfigStore;
