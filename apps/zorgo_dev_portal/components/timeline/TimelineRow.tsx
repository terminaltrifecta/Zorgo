"use client";

import { formatDistanceToNowStrict } from "date-fns";
import type { EventRow, Severity } from "@/lib/events";
import { SourcePill } from "./SourcePill";
import { SEVERITY_BG } from "./SeverityBar";
import {
    formatRelative,
    formatAbsolute,
    isUuid,
    isIsoDateTime,
} from "./PayloadView";

const DOT_BG = SEVERITY_BG;

type Props = {
    event: EventRow;
    selected?: boolean;
    onClick: () => void;
    /** Set when this row is a group head; renders ×N badge. */
    groupCount?: number;
    /** When set, shows elapsed time from this base instead of "X ago". */
    baseMs?: number;
    /** Show the source pill. Redundant when the view is already grouped by source; on for mixed-source views (e.g. request trace). */
    showSource?: boolean;
};

function formatElapsed(deltaMs: number): string {
    if (deltaMs < 1000)  return `+${deltaMs}ms`;
    if (deltaMs < 60000) return `+${(deltaMs / 1000).toFixed(1)}s`;
    return `+${(deltaMs / 60000).toFixed(1)}m`;
}

export function TimelineRow({ event, selected, onClick, groupCount, baseMs, showSource }: Props) {
    const eventMs = new Date(event.created_at).getTime();
    const timeLabel = baseMs != null
        ? formatElapsed(eventMs - baseMs)
        : formatDistanceToNowStrict(new Date(event.created_at));

    return (
        <button
            type="button"
            onClick={onClick}
            className={`group flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors ${
                selected ? "bg-white/10" : "hover:bg-white/[0.04]"
            }`}
        >
            <span
                title={formatAbsolute(new Date(event.created_at))}
                className="w-28 shrink-0 truncate text-right text-xs tabular-nums text-white/40"
            >
                {timeLabel}
            </span>

            <span
                className={`h-2 w-2 shrink-0 rounded-full ${DOT_BG[event.severity]}`}
                aria-label={event.severity}
            />

            <span className="shrink-0 truncate font-mono text-sm text-white">
                {event.event_name}
            </span>

            {groupCount && groupCount > 1 ? (
                <span className="shrink-0 rounded-full bg-white/10 px-2 py-1 text-xs tabular-nums text-white/70">
                    ×{groupCount}
                </span>
            ) : null}

            {showSource ? (
                <span className="shrink-0">
                    <SourcePill source={event.source} />
                </span>
            ) : null}

            <span className="min-w-0 flex-1 truncate text-xs text-white/50">
                {previewPayload(event.payload)}
            </span>
        </button>
    );
}

function previewPayload(payload: Record<string, unknown>): string {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(payload).slice(0, 3)) {
        parts.push(`${k}=${formatPreviewValue(v)}`);
    }
    return parts.join(" · ");
}

function formatPreviewValue(v: unknown): string {
    if (v === null || v === undefined) return "—";
    if (typeof v === "boolean") return String(v);
    if (typeof v === "number") return v.toLocaleString();
    if (typeof v === "string") {
        if (isUuid(v)) return `${v.slice(0, 8)}…`;
        if (isIsoDateTime(v)) return formatRelative(new Date(v));
        return v.length > 30 ? v.slice(0, 30) + "…" : v;
    }
    if (Array.isArray(v)) return `[${v.length}]`;
    if (typeof v === "object") return "{…}";
    return String(v);
}
