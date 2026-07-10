"use client";

import Link from "next/link";
import type { TableResult } from "@zorgo/universal/schemas";

type Status = "healthy" | "degraded" | "unhealthy" | "offline" | "no_data";

const STATUS_STYLE: Record<Status, { label: string; color: string; bg: string }> = {
    healthy:   { label: "Healthy",   color: "text-green-400",  bg: "bg-green-400/10"  },
    degraded:  { label: "Degraded",  color: "text-amber-400",  bg: "bg-amber-400/10"  },
    unhealthy: { label: "Unhealthy", color: "text-red-400",    bg: "bg-red-400/10"    },
    offline:   { label: "Offline",   color: "text-white/40",   bg: "bg-white/5"       },
    no_data:   { label: "No data",   color: "text-white/25",   bg: "bg-white/[0.03]"  },
};

const STATUS_ORDER: Status[] = ["healthy", "degraded", "unhealthy", "offline", "no_data"];

function parseCounts(result: TableResult): Record<Status, number> {
    const out = { healthy: 0, degraded: 0, unhealthy: 0, offline: 0, no_data: 0 };
    for (const row of result.rows) {
        const status = row[0] as Status;
        if (status in out) out[status] = row[1] as number;
    }
    return out;
}

type Props = { result: TableResult | null; loading: boolean };

export function FleetStatusTiles({ result, loading }: Props) {
    const counts = result ? parseCounts(result) : null;
    const total = result?.totalRows ?? 0;

    return (
        <div className="flex flex-col gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-white/50">
                Fleet — {loading ? "…" : `${total} device${total !== 1 ? "s" : ""}`}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {STATUS_ORDER.map((status) => {
                    const { label, color, bg } = STATUS_STYLE[status];
                    const count = counts?.[status] ?? 0;
                    return (
                        <Link
                            key={status}
                            href={`/portal/devices?status=${status}`}
                            className={`flex flex-col gap-1 rounded-xl border border-faintWhite p-4 transition-colors hover:bg-white/5 ${loading ? "opacity-50" : ""}`}
                        >
                            <span className={`text-3xl font-semibold tabular-nums ${color}`}>
                                {counts ? count : "—"}
                            </span>
                            <span className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium ${color} ${bg}`}>
                                {label}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
