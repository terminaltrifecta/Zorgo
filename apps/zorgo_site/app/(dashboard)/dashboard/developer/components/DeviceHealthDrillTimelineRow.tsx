"use client";

import { formatEstDateTime } from "../devMetricsUi";
import { resultBadgeClassName } from "./deviceHealthDetailResultBadge";

/** Backend sends `properties` as JSON.stringify; keep a narrow non-string fallback. */
export function formatDeviceHealthPropertiesJson(raw: unknown): string {
	if (raw === undefined || raw === null) return "";
	if (typeof raw !== "string") {
		return JSON.stringify(raw, null, 2);
	}
	if (raw === "") return "";
	try {
		return JSON.stringify(JSON.parse(raw), null, 2);
	} catch {
		return raw;
	}
}

export interface DeviceHealthDrillTimelineRowProps {
	resultLabel: string;
	timestampIso: string;
	titleDisplay: string;
	summary: string | null;
	showSignal: boolean;
	signalText: string;
	expanded: boolean;
	onToggle: () => void;
	propertiesColumnIndex: number;
	row: (string | number | boolean | null)[];
}

export function DeviceHealthDrillTimelineRow({
	resultLabel,
	timestampIso,
	titleDisplay,
	summary,
	showSignal,
	signalText,
	expanded,
	onToggle,
	propertiesColumnIndex,
	row,
}: DeviceHealthDrillTimelineRowProps) {
	const rawProperties =
		propertiesColumnIndex >= 0 ? row[propertiesColumnIndex] : undefined;
	const formattedProperties =
		expanded ? formatDeviceHealthPropertiesJson(rawProperties) : "";

	return (
		<li>
			<button
				type="button"
				onClick={onToggle}
				className="w-full rounded-lg border border-white/15 p-3 text-sm text-left cursor-pointer hover:border-white/30 hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
			>
				<div className="flex flex-wrap items-start justify-between gap-2">
					<div className="flex flex-wrap items-center gap-2 min-w-0">
						<span
							className={resultBadgeClassName(resultLabel, "drill")}
						>
							{resultLabel || "—"}
						</span>
						<span className="text-[10px] text-white/45 uppercase tracking-wide">
							{expanded ? "▼" : "▶"}
						</span>
					</div>
					<span className="text-[10px] text-white/60 whitespace-nowrap">
						{formatEstDateTime(timestampIso, true)}
					</span>
				</div>
				<p className="font-medium mt-1.5 line-clamp-2">{titleDisplay}</p>
				{summary ? (
					<p className="text-xs text-white/65 mt-0.5 line-clamp-3">
						{summary}
					</p>
				) : null}
				{showSignal ? (
					<p className="text-[10px] text-white/50 font-mono mt-1 break-all">
						{signalText}
					</p>
				) : null}
			</button>
			{expanded ? (
				<pre className="mt-1 ml-0 text-[10px] bg-white/[0.08] rounded-md p-2 overflow-x-auto font-mono whitespace-pre-wrap break-all max-h-48 overflow-y-auto text-white/90 border border-white/10">
					{formattedProperties}
				</pre>
			) : null}
		</li>
	);
}
