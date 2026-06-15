"use client";

import { LocationStore, AgentSkillConfigStore } from "@zorgo";
import { Switch } from "@headlessui/react";
import { Bot, Settings2 } from "lucide-react";
import { Bell } from "iconoir-react";
import { openSkillConfigModal } from "@/components/ModalMounter";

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
			<div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
				<div className="animate-pulse text-white/60">
					Loading franchise data...
				</div>
			</div>
		);
	}

	const isLoading = loading || loadingRegistry;

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="flex flex-col gap-2">
					<div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
						<Bot className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
						Agent Skills
					</div>
					<div className="text-white/60">
						Configure and manage AI agent skills active for your franchise.
					</div>
				</div>

				<div className="flex items-center">
					{isLoading && (
						<span className="text-xs text-white/50 animate-pulse font-semibold uppercase tracking-widest">
							Syncing registry...
						</span>
					)}
				</div>
			</div>

			{registry.length === 0 && !isLoading ? (
				<div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-6 text-white/60">
					<div className="flex items-start gap-4">
						<div className="p-3 rounded-2xl bg-primaryBg/60 border border-white/10">
							<Settings2 className="w-6 h-6 text-white/70" />
						</div>
						<div className="min-w-0">
							<p className="text-white font-semibold">No skills found</p>
							<p className="mt-1 text-sm text-white/60">
								There are no skills currently registered in the agent engine.
							</p>
						</div>
					</div>
				</div>
			) : (
				<div className="grid gap-4 md:grid-cols-2">
					{registry.map((skill) => {
						const config = configs.find((c) => c.skill_id === skill.id);
						const isEnabled = config?.enabled ?? false;

						return (
							<div
								key={skill.id}
								className={[
									"flex flex-col p-6 rounded-2xl border-2 transition-all relative overflow-hidden",
									isEnabled
										? "bg-lighterBg border-faintWhite"
										: "bg-lighterBg/60 border-transparent hover:border-faintWhite",
								].join(" ")}
							>
								<div className="flex items-start justify-between gap-4 mb-4">
									<div className="min-w-0">
										<h2 className="text-xl font-semibold tracking-tight text-white truncate">
											{skill.name}
										</h2>
										<div className="mt-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-white/40">
											<Bell className="w-3.5 h-3.5" strokeWidth={3} />
											<span>{skill.channel}</span>
										</div>
									</div>

									<Switch
										checked={isEnabled}
										onChange={() => toggleSkill(skill.id, isEnabled)}
										className={[
											"relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
											isEnabled ? "bg-white/20" : "bg-primaryBg/60",
										].join(" ")}
									>
										<span className="sr-only">Toggle {skill.name}</span>
										<span
											className={[
												"inline-block h-5 w-5 transform rounded-full transition-transform",
												isEnabled
													? "translate-x-6 bg-white"
													: "translate-x-1 bg-white/60",
											].join(" ")}
										/>
									</Switch>
								</div>

								<p
									className={[
										"text-sm leading-relaxed mb-6",
										isEnabled ? "text-white/70" : "text-white/60",
									].join(" ")}
								>
									{skill.description}
								</p>

								<div className="mt-auto pt-5 border-t border-white/10 flex items-center justify-between">
									<div className="flex items-center gap-2">
										<div
											className={[
												"w-2 h-2 rounded-full",
												isEnabled
													? "bg-emerald-400 animate-pulse"
													: "bg-white/20",
											].join(" ")}
										/>
										<span
											className={[
												"text-xs font-semibold",
												isEnabled ? "text-emerald-200" : "text-white/50",
											].join(" ")}
										>
											{isEnabled ? "Active & Running" : "Disabled"}
										</span>
									</div>

									<button
										type="button"
										onClick={() => openSkillConfigModal(skill.id, skill.name)}
										className="p-2 rounded-full text-white/80 hover:bg-white hover:text-primaryBg transition-colors"
									>
										<Settings2 className="w-4 h-4" />
									</button>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
