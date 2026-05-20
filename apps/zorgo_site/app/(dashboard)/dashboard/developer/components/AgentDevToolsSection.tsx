"use client";

import { useMemo, useState } from "react";
import { API_BASE_URL } from "@zorgo/universal/constants";
import supabase from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { devMutedClass, devSubtleClass } from "../devMetricsUi";

interface Props {
	franchiseId: number | null;
	locationId: number[];
}

type SkillKey =
	| "agent-test"
	| "inventory-alert"
	| "ingredient-unit-setup"
	| "component-unit-setup";

interface SkillCard {
	id: SkillKey;
	title: string;
	description: string;
	supportsRunTrigger: boolean;
	supportsForcePreview: boolean;
	buildPreviewSkillData: (locationId: number | undefined) => Record<string, unknown>;
	previewSeverity?: "info" | "warning" | "critical";
}

const SKILLS: SkillCard[] = [
	{
		id: "agent-test",
		title: "Agent Test",
		description:
			"Smoke-test alert: two-page flow with a 'Learn more' branch. Useful for verifying the dialog/Realtime path end-to-end.",
		supportsRunTrigger: false,
		supportsForcePreview: true,
		buildPreviewSkillData: () => ({}),
		previewSeverity: "info",
	},
	{
		id: "inventory-alert",
		title: "Low Stock",
		description:
			"Real trigger evaluates every ingredient/prep-ahead component at this location and only fires if stock is below the comfortable level. Force preview always shows the modal with synthetic numbers.",
		supportsRunTrigger: true,
		supportsForcePreview: true,
		buildPreviewSkillData: (locationId) => ({
			referenceType: "ingredient",
			referenceId: 0,
			referenceName: "Demo Ingredient",
			locationId: locationId ?? 0,
			currentStock: 120,
			comfortableLevel: 1500,
			threshold: 300,
			confidenceLow: true,
		}),
		previewSeverity: "warning",
	},
	{
		id: "ingredient-unit-setup",
		title: "Ingredient Unit Setup",
		description:
			"Real trigger fires when a location_ingredients row is added without grams_per_unit. Force preview shows the packaging-input page for a fake ingredient.",
		supportsRunTrigger: true,
		supportsForcePreview: true,
		buildPreviewSkillData: (locationId) => ({
			mode: "manual",
			items: [
				{
					locationIngredientId: 0,
					ingredientName: "Demo Ingredient",
					locationId: locationId ?? 0,
				},
			],
		}),
		previewSeverity: "info",
	},
	{
		id: "component-unit-setup",
		title: "Component Unit Setup",
		description:
			"Real trigger fires when a non-prepped location_components row needs unit setup. Force preview shows the packaging-input page for a fake component.",
		supportsRunTrigger: true,
		supportsForcePreview: true,
		buildPreviewSkillData: (locationId) => ({
			mode: "manual",
			items: [
				{
					locationComponentId: 0,
					componentName: "Demo Component",
					locationId: locationId ?? 0,
				},
			],
		}),
		previewSeverity: "info",
	},
];

async function getAccessToken(): Promise<string> {
	const {
		data: { session },
	} = await supabase.auth.getSession();
	if (!session?.access_token) throw new Error("Not authenticated");
	return session.access_token;
}

async function callAgentDev(
	path: "run-trigger" | "force-dispatch",
	body: Record<string, unknown>,
): Promise<{ ok: boolean; data: any }> {
	const token = await getAccessToken();
	const res = await fetch(`${API_BASE_URL}/agent-dev/${path}`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		},
		body: JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	return { ok: res.ok, data };
}

export function AgentDevToolsSection({ franchiseId, locationId }: Props) {
	const locId = useMemo(() => (locationId.length === 1 ? locationId[0] : undefined), [locationId]);
	const [busy, setBusy] = useState<string | null>(null);
	const [log, setLog] = useState<string[]>([]);

	const append = (line: string) =>
		setLog((prev) => [`${new Date().toLocaleTimeString()} — ${line}`, ...prev].slice(0, 10));

	const runTrigger = async (skill: SkillCard) => {
		if (!franchiseId) {
			append(`${skill.title}: cannot run — no franchise selected`);
			return;
		}
		setBusy(`${skill.id}:trigger`);
		const result = await callAgentDev("run-trigger", {
			skillId: skill.id,
			franchiseId,
			locationId: locId,
		});
		setBusy(null);
		if (result.ok) {
			const evaluated = result.data?.evaluated ?? 0;
			const dispatched = result.data?.dispatched ?? 0;
			if (dispatched > 0) {
				append(`${skill.title}: trigger fired ${dispatched} alert(s) — check the dialog`);
			} else {
				append(
					`${skill.title}: trigger ran (${evaluated} candidates, 0 dispatched — preconditions not met or duplicate alert pending)`,
				);
			}
		} else {
			append(`${skill.title}: trigger failed — ${result.data?.error ?? "unknown"}`);
		}
	};

	const forcePreview = async (skill: SkillCard) => {
		if (!franchiseId) {
			append(`${skill.title}: cannot preview — no franchise selected`);
			return;
		}
		setBusy(`${skill.id}:preview`);
		const result = await callAgentDev("force-dispatch", {
			skillId: skill.id,
			franchiseId,
			locationId: locId,
			severity: skill.previewSeverity ?? "warning",
			skillData: skill.buildPreviewSkillData(locId),
		});
		setBusy(null);
		if (result.ok) {
			append(`${skill.title}: dispatched alert ${result.data?.alertId ?? "?"}`);
		} else {
			append(`${skill.title}: preview failed — ${result.data?.error ?? "unknown"}`);
		}
	};

	if (!franchiseId) {
		return <p className={`text-sm ${devMutedClass}`}>Select a franchise to use agent tools.</p>;
	}

	return (
		<div className="flex flex-col gap-4">
			<p className={`text-sm ${devMutedClass}`}>
				<strong className="text-white">Run trigger</strong> calls the skill's real{" "}
				<code className="font-mono text-xs">onTrigger</code> against live data — same path as
				cron/event. <strong className="text-white">Force preview</strong> bypasses preconditions
				and dispatches a hand-built alert through{" "}
				<code className="font-mono text-xs">dispatchAlert</code>, so the modal always appears.
				Both flow through the Supabase Realtime broadcast the dashboard listens to.
			</p>

			<div className="grid gap-3 md:grid-cols-2">
				{SKILLS.map((skill) => {
					const triggerBusy = busy === `${skill.id}:trigger`;
					const previewBusy = busy === `${skill.id}:preview`;
					return (
						<div
							key={skill.id}
							className="rounded-lg border border-white/15 bg-white/[0.03] p-4 flex flex-col gap-3"
						>
							<div>
								<h3 className="text-sm font-semibold text-white">{skill.title}</h3>
								<p className={`mt-1 text-xs ${devSubtleClass}`}>{skill.description}</p>
							</div>
							<div className="flex flex-wrap gap-2">
								{skill.supportsRunTrigger && (
									<Button
										onClick={() => void runTrigger(skill)}
										disabled={busy !== null}
										className="h-8 px-3 text-xs bg-white/10 hover:bg-white/20 text-white border border-white/20"
									>
										{triggerBusy ? "Running..." : "Run trigger"}
									</Button>
								)}
								{skill.supportsForcePreview && (
									<Button
										onClick={() => void forcePreview(skill)}
										disabled={busy !== null}
										className="h-8 px-3 text-xs bg-violet-600 hover:bg-violet-500 text-white border border-violet-500"
									>
										{previewBusy ? "Dispatching..." : "Force preview"}
									</Button>
								)}
							</div>
						</div>
					);
				})}
			</div>

			{log.length > 0 && (
				<div className="rounded-md border border-white/15 bg-black/40 p-3 text-xs font-mono leading-relaxed text-white/85">
					{log.map((line, i) => (
						<div key={i}>{line}</div>
					))}
				</div>
			)}
		</div>
	);
}
