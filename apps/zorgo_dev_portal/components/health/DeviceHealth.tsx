"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";
import { Xmark } from "iconoir-react";
import { apiFetch } from "@zorgo/universal/utils/api";
import { titleCase } from "@zorgo";
import type { HealthView, HealthState, CheckSeverity, HealthStatus } from "@zorgo";
import { SlideOver, Section } from "@/components/SlideOver";
import { PayloadView, formatRelative } from "@/components/timeline";
import { useEventStore } from "@/store/EventStore";
import { statusTone, severityTone } from "./tone";

const SEVERITIES: CheckSeverity[] = ["critical", "warning", "info"];

// The device health control surface: status header + registry-driven checks grid,
// each check opening a panel with the severity-override control. Self-fetches its
// own HealthView and applies override PATCHes optimistically from the returned row.
export function DeviceHealth({ deviceId, onStatusLoad }: { deviceId: number; onStatusLoad: (s: HealthStatus | null) => void }) {
	const [view, setView] = useState<HealthView | null>(null);
	const [loading, setLoading] = useState(true);
	const [notFound, setNotFound] = useState(false);

	// Retain the selected check across the panel's close transition.
	const [selectedKey, setSelectedKey] = useState<string | null>(null);
	const [activeKey, setActiveKey] = useState<string | null>(null);
	useEffect(() => {
		if (selectedKey) setActiveKey(selectedKey);
	}, [selectedKey]);

	useEffect(() => {
		setLoading(true);
		setNotFound(false);
		apiFetch(`/device-health/${deviceId}`)
			.then((r) => {
				if (r.status === 404) {
					setNotFound(true);
					onStatusLoad(null);
					return null;
				}
				if (!r.ok) throw new Error(r.statusText);
				return r.json() as Promise<{ data: HealthView }>;
			})
			.then((d) => {
				if (d) {
					setView(d.data);
					onStatusLoad(d.data.status);
				}
			})
			.catch(console.error)
			.finally(() => setLoading(false));
	}, [deviceId]);

	const setOverride = useCallback(
		async (key: string, severity: CheckSeverity, defaultSeverity: CheckSeverity) => {
			// Selecting the registry default clears the override (send null).
			const body = {
				check_key: key,
				severity: severity === defaultSeverity ? null : severity,
				deviceId,
			};
			const r = await apiFetch(`/device-health/${deviceId}/overrides`, {
				method: "PATCH",
				body: JSON.stringify(body),
			});
			if (!r.ok) {
				console.error("override failed", r.statusText);
				return;
			}
			const { data } = (await r.json()) as { data: HealthView };
			setView(data);
		},
		[deviceId],
	);

	if (loading) return <p className="text-sm text-white/40">Loading health…</p>;
	if (notFound)
		return (
			<div className="rounded-2xl border border-faintWhite bg-lighterBg px-5 py-4 text-sm text-white/40">
				No health data yet — this device isn't live on the system.
			</div>
		);
	if (!view) return null;

	const failing = view.states.filter((s) => !s.healthy);
	const checks = [...view.states].sort((a, b) => Number(a.healthy) - Number(b.healthy));
	const activeState = view.states.find((s) => s.key === activeKey) ?? null;

	return (
		<div className="flex flex-col gap-4">
			{/* Status header */}
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-faintWhite bg-lighterBg px-5 py-4">
				<span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusTone(view.status)}`}>
					{view.status}
				</span>
				<span className="text-sm text-white/40">
					for {formatDistanceToNowStrict(new Date(view.updated_at))}
				</span>
				<span className="ml-auto text-xs text-white/40">
					{failing.length > 0 ? `${failing.length} failing · ` : ""}
					last beat{" "}
					{view.last_heartbeat_at ? formatRelative(new Date(view.last_heartbeat_at)) : "never"}
				</span>
			</div>

			{/* Checks grid */}
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{checks.map((s) => (
					<CheckCard key={s.key} state={s} onClick={() => setSelectedKey(s.key)} />
				))}
			</div>

			<SlideOver open={selectedKey != null} onClose={() => setSelectedKey(null)}>
				{activeState ? (
					<CheckPanel
						state={activeState}
						onClose={() => setSelectedKey(null)}
						onOverride={setOverride}
					/>
				) : null}
			</SlideOver>
		</div>
	);
}

function CheckCard({ state, onClick }: { state: HealthState; onClick: () => void }) {
	const tone = state.healthy ? "text-success bg-success/10" : severityTone(state.severity);
	return (
		<button
			type="button"
			onClick={onClick}
			className="flex flex-col gap-2 rounded-xl border border-faintWhite/40 bg-darkerBg/50 p-3 text-left transition-colors hover:border-white/20"
		>
			<span className="text-sm text-white/80">{titleCase(state.key)}</span>
			<span className={`w-fit rounded-full px-2 py-0.5 text-xs capitalize ${tone}`}>
				{state.healthy ? "healthy" : state.severity}
			</span>
		</button>
	);
}

function CheckPanel({
	state,
	onClose,
	onOverride,
}: {
	state: HealthState;
	onClose: () => void;
	onOverride: (key: string, severity: CheckSeverity, defaultSeverity: CheckSeverity) => void;
}) {
	const overridden = state.severity !== state.default_severity;
	const detail =
		state.detail && typeof state.detail === "object"
			? (state.detail as Record<string, unknown>)
			: null;
	const latestFailure = useEventStore((s) =>
		!state.healthy
			? (s.results?.rows.find(
					(e) =>
						e.event_name === "device.check_failed" &&
						(e.payload as { check_key?: string }).check_key === state.key,
				) ?? null)
			: null,
	);

	return (
		<div className="flex flex-col">
			<div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-faintWhite bg-lighterBg px-5 py-4">
				<div className="flex min-w-0 flex-col gap-1">
					<h2 className="text-base text-white">{titleCase(state.key)}</h2>
					<span className={`w-fit rounded-full px-2 py-0.5 text-xs capitalize ${state.healthy ? "text-success bg-success/10" : severityTone(state.severity)}`}>
						{state.healthy ? "healthy" : `failing · ${state.severity}`}
					</span>
				</div>
				<button
					type="button"
					onClick={onClose}
					className="rounded-full p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
					aria-label="Close panel"
				>
					<Xmark className="h-4 w-4" />
				</button>
			</div>

			<div className="flex flex-col gap-6 px-5 py-5">
				{latestFailure ? (
					<Section title="Last failure">
						<p className="text-sm text-white/70">
							{(latestFailure.payload as { reason?: string }).reason ?? "No reason recorded"}
						</p>
						{latestFailure.request_id ? (
							<Link
								href={`/portal/trace/${latestFailure.request_id}`}
								className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-faintWhite/30 px-3 py-2 text-xs text-white/60 transition-colors hover:border-white/20 hover:text-white"
							>
								View full trace →
							</Link>
						) : null}
					</Section>
				) : null}

				{detail ? (
					<Section title="Detail">
						<PayloadView value={detail} />
					</Section>
				) : null}

				<Section title="Severity">
					<select
						value={state.severity}
						onChange={(e) =>
							onOverride(state.key, e.target.value as CheckSeverity, state.default_severity)
						}
						className="w-full rounded-lg border border-faintWhite/40 bg-darkerBg px-3 py-2 text-sm text-white"
					>
						{SEVERITIES.map((sev) => (
							<option key={sev} value={sev}>
								{titleCase(sev)}
								{sev === state.default_severity ? " (default)" : ""}
							</option>
						))}
					</select>
					{overridden ? (
						<p className="text-xs text-white/40">
							Overridden from {state.default_severity} — select {titleCase(state.default_severity)} to revert.
						</p>
					) : null}
				</Section>
			</div>
		</div>
	);
}
