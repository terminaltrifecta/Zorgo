"use client";

import { formatEstDateTime } from "../devMetricsUi";
import {
	resultBadgeClassName,
	type ResultBadgeContext,
} from "./deviceHealthDetailResultBadge";

export type SummaryTileInteractionVariant =
	| "sync_drillable"
	| "sync_static"
	| "periodic_drillable"
	| "periodic_disabled";

const TILE_BUTTON_CLASS: Record<SummaryTileInteractionVariant, string> = {
	sync_drillable:
		"w-full rounded-lg border border-white/15 p-3 text-sm text-left transition-colors cursor-pointer hover:border-white/30 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25",
	sync_static:
		"w-full rounded-lg border border-white/15 p-3 text-sm text-left transition-colors cursor-default opacity-90",
	periodic_drillable:
		"w-full rounded-lg border border-white/15 p-3 text-sm text-left transition-colors cursor-pointer hover:border-white/30 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25",
	periodic_disabled:
		"w-full rounded-lg border border-white/15 p-3 text-sm text-left transition-colors cursor-not-allowed opacity-70",
};

export interface DeviceHealthSummaryTileProps {
	interactionVariant: SummaryTileInteractionVariant;
	badgeContext: ResultBadgeContext;
	/** Raw status/result string from the metric row. */
	resultLabel: string;
	/** When true, omit the badge row entirely (sync cards with no result). */
	hideBadgeWhenEmpty?: boolean;
	timestampIso: string;
	title: string;
	subtitle: string | null;
	/** When true, render the subtitle line even if empty (sync command cards). */
	subtitleAlways?: boolean;
	/** Periodic titles use line-clamp-2; sync titles do not. */
	titleLineClamp2?: boolean;
	onClick?: () => void;
}

export function DeviceHealthSummaryTile({
	interactionVariant,
	badgeContext,
	resultLabel,
	hideBadgeWhenEmpty,
	timestampIso,
	title,
	subtitle,
	subtitleAlways,
	titleLineClamp2,
	onClick,
}: DeviceHealthSummaryTileProps) {
	const showBadge = !(hideBadgeWhenEmpty && !resultLabel);
	const displayBadgeText =
		badgeContext === "periodic_summary" ? resultLabel || "—" : resultLabel;

	return (
		<button
			type="button"
			disabled={
				interactionVariant === "periodic_disabled" ||
				interactionVariant === "sync_static"
			}
			onClick={onClick}
			className={TILE_BUTTON_CLASS[interactionVariant]}
		>
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="flex flex-wrap items-center gap-2 min-w-0">
					{showBadge && displayBadgeText ? (
						<span
							className={resultBadgeClassName(resultLabel, badgeContext)}
						>
							{displayBadgeText}
						</span>
					) : null}
				</div>
				<span className="text-[10px] text-white/60 whitespace-nowrap">
					{formatEstDateTime(timestampIso, true)}
				</span>
			</div>
			<p
				className={`font-medium mt-1.5 ${titleLineClamp2 ? "line-clamp-2" : ""}`}
			>
				{title}
			</p>
			{subtitleAlways ? (
				<p className="text-xs text-white/65 mt-0.5 line-clamp-3">
					{subtitle ?? ""}
				</p>
			) : subtitle ? (
				<p className="text-xs text-white/65 mt-0.5 line-clamp-3">{subtitle}</p>
			) : null}
		</button>
	);
}
