"use client";

import { create } from "zustand";
import { SourceSchema, PIPELINE_STAGES } from "@zorgo";
import type { FilterAxis } from "../components/filter/types";

const SERVICE_OPTIONS = [
    { value: "gateway",            label: "Gateway" },
    { value: "main_service",       label: "Main Service" },
    { value: "agent_service",      label: "Agent Service" },
    { value: "background_workers", label: "Workers" },
];

// ─── Axis registry ────────────────────────────────────────────────────────────
// ponytail: franchise/location options are empty here; enriched at render time from LocationStore

export const ALL_AXES = {
	severity: {
		key: "severity",
		label: "Severity",
		type: "multi" as const,
		options: [
			{ value: "debug", label: "Debug" },
			{ value: "info", label: "Info" },
			{ value: "warn", label: "Warn" },
			{ value: "error", label: "Error" },
		],
	},
	source: {
		key: "source",
		label: "Source",
		type: "multi" as const,
		options: SourceSchema.options.map((s) => ({ value: s, label: s })),
	},
	time: { key: "time", label: "Time", type: "time" as const },
	search: {
		key: "search",
		label: "Search",
		type: "text" as const,
		placeholder: "search…",
	},
	service: {
		key: "service",
		label: "Service",
		type: "select" as const,
		options: SERVICE_OPTIONS,
	},
	platform: {
		key: "platform",
		label: "Platform",
		type: "select" as const,
		options: [
			{ value: "pos", label: "POS" },
			{ value: "kiosk", label: "Kiosk" },
			{ value: "kitchen_display", label: "KDS" },
		],
	},
	status: {
		key: "status",
		label: "Status",
		type: "multi" as const,
		options: [
			{ value: "healthy", label: "Healthy" },
			{ value: "degraded", label: "Degraded" },
			{ value: "unhealthy", label: "Unhealthy" },
			{ value: "offline", label: "Offline" },
			{ value: "no_data", label: "No data" },
		],
	},
	franchise: {
		key: "franchise",
		label: "Franchise",
		type: "select" as const,
		options: [] as { value: string; label: string }[],
	},
	location: {
		key: "location",
		label: "Location",
		type: "select" as const,
		options: [] as { value: string; label: string }[],
	},
	pipeline_stage: {
		key: "pipeline_stage",
		label: "Stage",
		type: "select" as const,
		options: PIPELINE_STAGES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) })),
	},
	assigned_rep: {
		key: "assigned_rep",
		label: "Rep",
		type: "select" as const,
		options: [] as { value: string; label: string }[],
	},
	block: {
		key: "block",
		label: "Block",
		type: "multi" as const,
		options: [] as { value: string; label: string }[],
	},
} satisfies Record<string, FilterAxis>;

// ─── Store ────────────────────────────────────────────────────────────────────

type State = {
	values: Record<string, string | undefined>;
	setValue: (key: string, value: string | undefined) => void;
	clearAll: () => void;
};

export const useFilterStore = create<State>((set) => ({
	values: {},
	setValue: (key, value) =>
		set((s) => ({ values: { ...s.values, [key]: value } })),
	clearAll: () => set({ values: {} }),
}));
