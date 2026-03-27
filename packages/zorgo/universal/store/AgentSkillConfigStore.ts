import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as universalSupabase } from "../utils/supabase";

export interface SkillConfig {
	franchise_id: number;
	skill_id: string;
	enabled: boolean;
	config: Record<string, unknown>;
	updated_at: string;
}

interface AgentSkillConfigState {
	configs: SkillConfig[];
	loading: boolean;
	error: string | null;
	supabaseClient: SupabaseClient;

	setSupabaseClient: (client: SupabaseClient) => void;

	fetchConfigs: (franchiseId: number) => Promise<void>;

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
			loading: false,
			error: null,
			supabaseClient: universalSupabase,

			setSupabaseClient: (client) => set({ supabaseClient: client }),

			fetchConfigs: async (franchiseId) => {
				set({ loading: true, error: null });

				const { data, error } = await get()
					.supabaseClient.from("agent_skill_config")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) {
					set({ loading: false, error: error.message });
					return;
				}

				set({ configs: data ?? [], loading: false });
			},

			enableSkill: async (franchiseId, skillId) => {
				const { error } = await get()
					.supabaseClient.from("agent_skill_config")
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

				set((state) => ({
					configs: state.configs.map((c) =>
						c.franchise_id === franchiseId && c.skill_id === skillId
							? { ...c, enabled: true }
							: c,
					),
				}));
			},

			disableSkill: async (franchiseId, skillId) => {
				const { error } = await get()
					.supabaseClient.from("agent_skill_config")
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
				const { error } = await get()
					.supabaseClient.from("agent_skill_config")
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
