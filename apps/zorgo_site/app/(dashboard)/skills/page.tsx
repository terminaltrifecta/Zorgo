"use client";

import { LocationStore, AgentSkillConfigStore } from "@zorgo";
import { Switch } from "@headlessui/react";
import { Bot, Settings2 } from "lucide-react";
import { Bell } from "iconoir-react";

export default function SkillsPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);
	const configs = AgentSkillConfigStore((state) => state.configs);
	const registry = AgentSkillConfigStore((state) => state.registry);
	const loading = AgentSkillConfigStore((state) => state.loading);
	const loadingRegistry = AgentSkillConfigStore(
		(state) => state.loadingRegistry,
	);

	const enableSkill = AgentSkillConfigStore((state) => state.enableSkill);
	const disableSkill = AgentSkillConfigStore((state) => state.disableSkill);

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

	const isLoading = loading || loadingRegistry;

	return (
		<div className="w-full h-full min-h-screen p-4 sm:p-6 lg:p-8 flex flex-col gap-8 max-w-5xl mx-auto">
			<div className="flex flex-col gap-2">
				<h1 className="text-4xl font-bold flex items-center gap-3">
					<Bot className="w-10 h-10 text-zirple-200" />
					Agent Skills
				</h1>
				<p className="text-lg text-gray-500">
					Configure and manage AI agent skills active for your franchise.
				</p>
			</div>

			<div className="flex flex-col gap-6">
				<div className="flex items-center justify-betweenpb-4">
					{isLoading && (
						<span className="text-xs text-gray-400 animate-pulse font-medium uppercase tracking-widest">
							Syncing Registry...
						</span>
					)}
				</div>

				{registry.length === 0 && !isLoading ? (
					<div className="text-gray-500 py-16 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center gap-4">
						<div className="p-4 bg-gray-100 rounded-full">
							<Settings2 className="w-10 h-10 text-gray-400" />
						</div>
						<div className="flex flex-col gap-1">
							<p className="text-lg font-semibold text-gray-900">
								No Skills Found
							</p>
							<p className="text-sm max-w-xs mx-auto">
								There are no skills currently registered in the agent engine.
							</p>
						</div>
					</div>
				) : (
					<div className="grid gap-6 md:grid-cols-2">
						{registry.map((skill) => {
							const config = configs.find((c) => c.skill_id === skill.id);
							const isEnabled = config?.enabled ?? false;

							return (
								<div
									key={skill.id}
									className={`flex flex-col p-6 rounded-3xl border transition-all duration-300 relative overflow-hidden group ${
										isEnabled
											? "bg-white border-zirple-200"
											: "bg-gray-50/50 border-gray-200"
									}`}>

									<div className="flex items-center justify-between mb-4 relative z-10">
										<h2 className="text-xl font-bold text-gray-900 tracking-wider">
											{skill.name}
										</h2>

										<div className="flex items-center gap-2">
											<span className="">
												<Bell
													className="text-gray-400 w-3 h-3"
													strokeWidth={3}
												/>
											</span>
											<span className="text-[10px] font-bold uppercase tracking-tighter text-gray-400">
												{skill.channel}
											</span>
										</div>

										<Switch
											checked={isEnabled}
											onChange={() => toggleSkill(skill.id, isEnabled)}
											className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none ring-offset-2 focus:ring-2 focus:ring-zirple-200 ${
												isEnabled ? "bg-zirple-200" : "bg-gray-300"
											}`}>
											<span className="sr-only">Toggle {skill.name}</span>
											<span
												className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${
													isEnabled ? "translate-x-7" : "translate-x-1"
												}`}
											/>
										</Switch>
									</div>

									<p
										className={`text-sm leading-relaxed mb-6 relative z-10 transition-colors duration-300 ${
											isEnabled ? "text-gray-600" : "text-gray-500"
										}`}>
										{skill.description}
									</p>

									<div className="mt-auto pt-5 border-t border-gray-100/60 flex items-center justify-between relative z-10">
										<div className="flex items-center gap-2">
											<div
												className={`w-2 h-2 rounded-full ${isEnabled ? "bg-green-500 animate-pulse" : "bg-gray-300"}`}
											/>
											<span
												className={`text-xs font-semibold ${isEnabled ? "text-green-700" : "text-gray-500"}`}>
												{isEnabled ? "Active & Running" : "Disabled"}
											</span>
										</div>

										<button className="p-2 text-gray-400 hover:text-zirple-200 hover:bg-zirple-200 rounded-xl transition-all">
											<Settings2 className="w-4 h-4" />
										</button>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</div>
	);
}
