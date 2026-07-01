"use client";

import { Copy } from "iconoir-react";
import { useState } from "react";
import type { EventRow } from "@/lib/events";

/** Always-on context section in the side panel. */
export function ContextRow({ event }: { event: EventRow }) {
    const items: Array<{ label: string; value: string | number | null }> = [
        { label: "request_id", value: event.request_id },
        { label: "user_id", value: event.user_id },
        { label: "session_id", value: event.session_id },
        { label: "franchise_id", value: event.franchise_id },
        { label: "location_id", value: event.location_id },
        { label: "device_id", value: event.device_id },
    ].filter((i) => i.value != null);

    if (items.length === 0) return null;

    return (
        <dl className="flex flex-col gap-2">
            {items.map((item) => (
                <div
                    key={item.label}
                    className="grid grid-cols-[7rem_1fr] items-center gap-3 text-sm"
                >
                    <dt className="font-mono text-xs uppercase tracking-wide text-white/40">
                        {item.label}
                    </dt>
                    <dd className="min-w-0 text-white">
                        <CopyableText value={String(item.value)} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function CopyableText({ value }: { value: string }) {
    const [copied, setCopied] = useState(false);
    const isLong = value.length > 16;
    const display = isLong ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
    return (
        <button
            type="button"
            onClick={() => {
                navigator.clipboard.writeText(value);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
            }}
            title={value}
            className="group inline-flex items-center gap-2 text-xs text-white/80 transition-colors hover:text-white"
        >
            <span>{display}</span>
            <Copy
                className={`h-3 w-3 transition-opacity ${
                    copied
                        ? "opacity-100 text-health-healthy"
                        : "opacity-0 group-hover:opacity-60"
                }`}
            />
        </button>
    );
}
