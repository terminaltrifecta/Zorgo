"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
	Activity,
	Computer,
	Server,
	Globe,
	GraphUp,
	Search,
	NavArrowRight,
	Running,
} from "iconoir-react";
import { z } from "zod";
import { useFilterStore } from "@/store/FilterStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { AuthStore } from "@zorgo/universal/store/AuthStore";

// ─── Types ────────────────────────────────────────────────────────────────────

type CommandItem = {
	id: string;
	label: string;
	icon: React.ReactNode;
	action: () => void;
};

type CommandSource = {
	id: string;
	heading: string;
	resolve: (query: string) => CommandItem[];
};

// ─── Query patterns ───────────────────────────────────────────────────────────

const Pattern = {
	uuid: z.string().uuid(),
	numeric: z.string().regex(/^\d+$/),
};
const is = (schema: z.ZodTypeAny, q: string) => schema.safeParse(q).success;
const matches = (target: string, q: string) =>
	target.toLowerCase().includes(q.toLowerCase());

// ─── Group heading ────────────────────────────────────────────────────────────

const Heading = ({ children }: { children: string }) => (
	<span className="px-2 pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-white/30">
		{children}
	</span>
);

// ─── Registry ─────────────────────────────────────────────────────────────────

function useSources(): CommandSource[] {
	const router = useRouter();
	const clearAll = useFilterStore((s) => s.clearAll);
	const franchises = useLocationStore((s) => s.franchises);
	const locations = useLocationStore((s) => s.locations);

	const go = (path: string, filters?: Record<string, string>) => {
		const params = new URLSearchParams();
		if (filters) Object.entries(filters).forEach(([k, v]) => params.set(k, v));
		router.push(`${path}${params.size ? `?${params}` : ""}`);
	};

	return [
		{
			id: "nav",
			heading: "Pages",
			resolve: (q) => {
				const NAV = [
					{
						id: "nav-overview",
						label: "Developer Overview",
						icon: <Activity className="h-4 w-4" />,
						href: "/portal",
					},
					{
						id: "nav-devices",
						label: "Devices",
						icon: <Computer className="h-4 w-4" />,
						href: "/portal/devices",
					},
					{
						id: "nav-backend",
						label: "Backend",
						icon: <Server className="h-4 w-4" />,
						href: "/portal/backend",
					},
					{
						id: "nav-website",
						label: "Website",
						icon: <Globe className="h-4 w-4" />,
						href: "/portal/website",
					},
					{
						id: "nav-sales",
						label: "Sales",
						icon: <GraphUp className="h-4 w-4" />,
						href: "/portal/sales",
					},
				];
				const filtered = q ? NAV.filter((n) => matches(n.label, q)) : NAV;
				return filtered.map((n) => ({
					...n,
					action: () => router.push(n.href),
				}));
			},
		},
		{
			id: "franchises",
			heading: "Franchises",
			resolve: (q) => {
				if (!q) return [];
				return franchises
					.filter(
						(f) => matches(f.name, q) || String(f.franchise_id).startsWith(q),
					)
					.flatMap((f) => [
						{
							id: `franchise-${f.franchise_id}-devices`,
							label: `Go to ${f.name} devices`,
							icon: <Computer className="h-4 w-4" />,
							action: () =>
								go("/portal/devices", { franchise: String(f.franchise_id) }),
						},
						{
							id: `franchise-${f.franchise_id}-errors`,
							label: `Go to ${f.name} errors`,
							icon: <Running className="h-4 w-4" />,
							action: () =>
								go("/portal/devices", {
									franchise: String(f.franchise_id),
									status: "error",
								}),
						},
					]);
			},
		},
		{
			id: "locations",
			heading: "Locations",
			resolve: (q) => {
				if (!q) return [];
				return locations
					.filter(
						(l) => matches(l.name, q) || String(l.location_id).startsWith(q),
					)
					.flatMap((l) => [
						{
							id: `location-${l.location_id}-devices`,
							label: `Go to ${l.name} devices`,
							icon: <Computer className="h-4 w-4" />,
							action: () =>
								go("/portal/devices", { location: String(l.location_id) }),
						},
						{
							id: `location-${l.location_id}-errors`,
							label: `Go to ${l.name} errors`,
							icon: <Running className="h-4 w-4" />,
							action: () =>
								go("/portal/devices", {
									location: String(l.location_id),
									status: "error",
								}),
						},
					]);
			},
		},
		{
			id: "trace",
			heading: "Trace",
			resolve: (q) => {
				if (!is(Pattern.uuid, q)) return [];
				return [
					{
						id: `trace-${q}`,
						label: `Trace request ${q}`,
						icon: <Search className="h-4 w-4" />,
						action: () => router.push(`/portal/trace/${q}`),
					},
				];
			},
		},
		{
			id: "research",
			heading: "Sales Research",
			resolve: (q) => {
				if (!q || is(Pattern.uuid, q) || is(Pattern.numeric, q)) return [];
				const knownFranchise = franchises.some((f) => matches(f.name, q));
				if (knownFranchise) return [];
				return [
					{
						id: `research-${q}`,
						label: `Research "${q}" on sales page`,
						icon: <NavArrowRight className="h-4 w-4" />,
						action: () => {
							router.push(`/portal/sales?q=${encodeURIComponent(q)}`);
						},
					},
				];
			},
		},
		{
			id: "actions",
			heading: "Actions",
			resolve: (q) => {
				const ACTIONS: CommandItem[] = [
					{
						id: "action-clear-filters",
						label: "Clear all filters",
						icon: <Running className="h-4 w-4" />,
						action: () => clearAll(),
					},
					{
						id: "action-sign-out",
						label: "Sign out",
						icon: <NavArrowRight className="h-4 w-4" />,
						action: () => AuthStore.getState().signOut(),
					},
				];
				return q ? ACTIONS.filter((a) => matches(a.label, q)) : [];
			},
		},
	];
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CommandPalette() {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const sources = useSources();

	useEffect(() => {
		const down = (e: KeyboardEvent) => {
			if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				setOpen((o) => !o);
			}
		};
		document.addEventListener("keydown", down);
		return () => document.removeEventListener("keydown", down);
	}, []);

	const close = () => {
		setOpen(false);
		setQuery("");
	};

	const results = sources
		.map((s) => ({ ...s, items: s.resolve(query) }))
		.filter((s) => s.items.length > 0);

	if (!open) return null;

	return (
		<div
			className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[20vh]"
			onMouseDown={(e) => e.target === e.currentTarget && close()}>
			<Command
				shouldFilter={false}
				className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-darkerBg shadow-2xl"
				onKeyDown={(e) => e.key === "Escape" && close()}>
				<div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
					<Search className="h-4 w-4 shrink-0 text-white/40" />
					<Command.Input
						value={query}
						onValueChange={setQuery}
						placeholder="Search pages, franchises, devices…"
						className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/30"
						autoFocus
					/>
					<kbd className="rounded border border-white/10 px-1.5 py-0.5 text-xs text-white/30">
						esc
					</kbd>
				</div>

				<Command.List className="max-h-80 overflow-y-auto p-2">
					{results.length === 0 && (
						<Command.Empty className="py-8 text-center text-sm text-white/30">
							No results
						</Command.Empty>
					)}

					{results.map((source) => (
						<Command.Group
							key={source.id}
							heading={<Heading>{source.heading}</Heading>}>
							{source.items.map((item) => (
								<Command.Item
									key={item.id}
									value={item.id}
									onSelect={() => {
										item.action();
										close();
									}}
									className="flex cursor-pointer items-center gap-3 rounded-lg p-2 text-sm text-white/70 aria-selected:bg-white/10 aria-selected:text-white">
									<span className="shrink-0 text-white/40">{item.icon}</span>
									{item.label}
								</Command.Item>
							))}
						</Command.Group>
					))}
				</Command.List>
			</Command>
		</div>
	);
}
