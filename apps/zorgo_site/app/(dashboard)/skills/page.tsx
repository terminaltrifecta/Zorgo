"use client";

import { useEffect, useState } from "react";
import { LocationStore, AgentSkillConfigStore } from "@zorgo";
import { Switch } from "@headlessui/react";
import { Plus, Bot, Settings2 } from "lucide-react";

export default function SkillsPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);
	const configs = AgentSkillConfigStore((state) => state.configs);
	const loading = AgentSkillConfigStore((state) => state.loading);
	const fetchConfigs = AgentSkillConfigStore((state) => state.fetchConfigs);
	const enableSkill = AgentSkillConfigStore((state) => state.enableSkill);
	const disableSkill = AgentSkillConfigStore((state) => state.disableSkill);

	const [newSkillId, setNewSkillId] = useState("");

	useEffect(() => {
		if (franchiseId) {
			fetchConfigs(franchiseId);
		}
	}, [franchiseId, fetchConfigs]);

	const handleAddSkill = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!newSkillId.trim() || !franchiseId) return;

		// Enabling it effectively upserts it into the configs list
		await enableSkill(franchiseId, newSkillId.trim());
		setNewSkillId("");
		fetchConfigs(franchiseId);
	};

	const toggleSkill = async (skillId: string, currentlyEnabled: boolean) => {
		if (!franchiseId) return;
		if (currentlyEnabled) {
			await disableSkill(franchiseId, skillId);
		} else {
			await enableSkill(franchiseId, skillId);
		}
	};

	if (!franchiseId) {
		return (
			<div className="w-full h-full min-h-screen p-4 sm:p-6 flex items-center justify-center">
				<p className="text-xl text-gray-500">Loading franchise data...</p>
			</div>
		);
	}

	return (
		<div className="w-full h-full min-h-screen p-4 sm:p-6 lg:p-8 flex flex-col gap-8 max-w-5xl mx-auto">
			<div className="flex flex-col gap-2">
				<h1 className="text-4xl text-fontColor font-bold flex items-center gap-3">
					<Bot className="w-10 h-10 text-zirple-500" />
					Agent Skills
				</h1>
				<p className="text-lg text-gray-500">
					Configure and manage AI agent skills active for your franchise.
				</p>
			</div>

			<div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col gap-6">
				<div className="flex flex-col gap-1">
					<h2 className="text-xl font-semibold text-gray-900">Add a New Skill</h2>
					<p className="text-sm text-gray-500">
						Enter the exact Skill ID provided by the Zorgo team to activate it.
					</p>
				</div>
				<form onSubmit={handleAddSkill} className="flex items-center gap-3">
					<input
						type="text"
						value={newSkillId}
						onChange={(e) => setNewSkillId(e.target.value)}
						placeholder="e.g. personal-marketer"
						className="flex-1 max-w-md px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-zirple-500/50 focus:border-zirple-500 bg-white"
					/>
					<button
						type="submit"
						disabled={!newSkillId.trim()}
						className="flex items-center gap-2 px-6 py-3 bg-zirple-600 hover:bg-zirple-700 disabled:bg-gray-300 text-white rounded-xl font-medium transition-colors"
					>
						<Plus className="w-5 h-5" />
						Register
					</button>
				</form>
			</div>

			<div className="flex flex-col gap-4">
				<h2 className="text-2xl font-semibold text-gray-900 mt-4">Configured Skills</h2>
				
				{loading && configs.length === 0 ? (
					<div className="text-gray-500 py-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
						Loading skills...
					</div>
				) : configs.length === 0 ? (
					<div className="text-gray-500 py-12 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 flex flex-col items-center gap-3">
						<Settings2 className="w-10 h-10 text-gray-400" />
						<p>No skills configured yet. Add one above to get started.</p>
					</div>
				) : (
					<div className="grid gap-4 md:grid-cols-2">
						{configs.map((config) => (
							<div
								key={config.skill_id}
								className={`flex flex-col p-6 rounded-2xl border transition-all ${
									config.enabled 
										? "bg-white border-zirple-200 shadow-sm" 
										: "bg-gray-50 border-gray-200 opacity-75"
								}`}
							>
								<div className="flex items-center justify-between mb-4">
									<div className="flex items-center gap-3">
										<div className={`p-2 rounded-lg ${config.enabled ? "bg-zirple-100 text-zirple-600" : "bg-gray-200 text-gray-500"}`}>
											<Bot className="w-6 h-6" />
										</div>
										<h3 className="text-lg font-bold text-gray-900 font-mono">
											{config.skill_id}
										</h3>
									</div>
									<Switch
										checked={config.enabled}
										onChange={() => toggleSkill(config.skill_id, config.enabled)}
										className={`${
											config.enabled ? "bg-zirple-500" : "bg-gray-300"
										} relative inline-flex h-7 w-14 items-center rounded-full transition-colors focus:outline-none`}
									>
										<span className="sr-only">Toggle {config.skill_id}</span>
										<span
											className={`${
												config.enabled ? "translate-x-8" : "translate-x-1"
											} inline-block h-5 w-5 transform rounded-full bg-white transition-transform`}
										/>
									</Switch>
								</div>
								
								<div className="text-sm text-gray-500 mt-auto">
									<span className="font-medium text-gray-700">Status:</span>{" "}
									{config.enabled ? (
										<span className="text-green-600 font-medium">Active</span>
									) : (
										<span className="text-gray-500">Disabled</span>
									)}
								</div>
								<div className="text-xs text-gray-400 mt-2 font-mono break-all line-clamp-2">
									Config: {JSON.stringify(config.config)}
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
