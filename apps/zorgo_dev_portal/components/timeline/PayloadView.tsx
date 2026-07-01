"use client";

import { Fragment, useState } from "react";
import { Copy, OpenNewWindow } from "iconoir-react";
import { format, formatDistanceToNowStrict } from "date-fns";

/**
 * Recursive, value-shape-aware renderer for jsonb payloads.
 *
 * Layout strategy:
 * - Primitive siblings share one grid so keys align (no key-column thrash)
 * - Complex children (objects, arrays of objects) get their own block with a
 *   vertical guide line on the left for indent — no nested boxes
 *
 * Detects: uuid, ISO datetime, http url, money-named numbers, plain numbers,
 * booleans, nulls, nested objects, arrays.
 */
export function PayloadView({ value }: { value: Record<string, unknown> }) {
    return <Tree value={value} depth={0} />;
}

function Tree({
    value,
    depth,
}: {
    value: Record<string, unknown>;
    depth: number;
}) {
    const entries = Object.entries(value);
    if (entries.length === 0) {
        return <span className="text-sm text-white/30">—</span>;
    }

    const primitives = entries.filter(([, v]) => !isComplex(v));
    const complex = entries.filter(([, v]) => isComplex(v));

    return (
        <div className="flex flex-col gap-3">
            {primitives.length > 0 ? (
                <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2">
                    {primitives.map(([k, v]) => (
                        <Fragment key={k}>
                            <dt className="self-baseline font-mono text-xs uppercase tracking-wide text-white/40">
                                {k}
                            </dt>
                            <dd className="min-w-0 self-baseline text-sm text-white">
                                <ValueRenderer value={v} keyName={k} />
                            </dd>
                        </Fragment>
                    ))}
                </dl>
            ) : null}

            {complex.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-2">
                    <span className="font-mono text-xs uppercase tracking-wide text-white/40">
                        {k}
                    </span>
                    <div className="border-l border-faintWhite/40 pl-4">
                        {Array.isArray(v) ? (
                            <ArrayValue value={v} depth={depth + 1} />
                        ) : (
                            <Tree
                                value={v as Record<string, unknown>}
                                depth={depth + 1}
                            />
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

function ValueRenderer({
    value,
    keyName,
}: {
    value: unknown;
    keyName?: string;
}) {
    if (value === null || value === undefined) {
        return <span className="text-white/30">—</span>;
    }

    if (typeof value === "boolean") {
        return (
            <span
                className={`inline-flex rounded-full px-2 py-1 text-xs ${
                    value
                        ? "bg-health-healthy/15 text-health-healthy"
                        : "bg-white/5 text-white/60"
                }`}
            >
                {String(value)}
            </span>
        );
    }

    if (typeof value === "number") {
        const money =
            keyName != null &&
            /^(total|amount|price|subtotal|tax|fee|discount|cost)$/i.test(
                keyName,
            );
        return (
            <span className="tabular-nums">
                {money ? formatMoney(value) : value.toLocaleString()}
            </span>
        );
    }

    if (typeof value === "string") {
        if (isUuid(value)) return <UuidValue value={value} />;
        if (isIsoDateTime(value)) return <DateValue value={value} />;
        if (isUrl(value)) return <UrlValue value={value} />;
        return <span className="whitespace-pre-wrap break-words">{value}</span>;
    }

    return <span>{String(value)}</span>;
}

// ─── Specialized value renderers ──────────────────────────────────────────────

function UuidValue({ value }: { value: string }) {
    const [copied, setCopied] = useState(false);
    const head = value.slice(0, 8);
    const tail = value.slice(-4);

    return (
        <button
            type="button"
            onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(value);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
            }}
            title={value}
            className="group inline-flex items-center gap-2 text-xs text-white/80 transition-colors hover:text-white"
        >
            <span>
                {head}…{tail}
            </span>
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

function DateValue({ value }: { value: string }) {
    const d = new Date(value);
    const rel = formatRelative(d);
    const abs = formatAbsolute(d);
    return (
        <span title={abs} className="tabular-nums text-white/80">
            {rel}
        </span>
    );
}

function UrlValue({ value }: { value: string }) {
    return (
        <a
            href={value}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 break-all text-xs text-source-site underline-offset-2 hover:underline"
        >
            {truncate(value, 64)}
            <OpenNewWindow className="h-3 w-3 shrink-0" />
        </a>
    );
}

function ArrayValue({ value, depth }: { value: unknown[]; depth: number }) {
    if (value.length === 0) return <span className="text-white/30">[ ]</span>;

    const allPrimitive = value.every((v) => !isComplex(v));

    if (allPrimitive) {
        return (
            <div className="flex flex-wrap gap-2">
                {value.map((v, i) => (
                    <span
                        key={i}
                        className="inline-flex rounded border border-faintWhite/40 px-2 py-1 text-xs text-white/80"
                    >
                        {v === null ? "—" : formatPrimitive(v)}
                    </span>
                ))}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            {value.map((v, i) => (
                <div key={i} className="flex flex-col gap-2">
                    <span className="font-mono text-xs uppercase tracking-wide text-white/30">
                        [{i}]
                    </span>
                    {Array.isArray(v) ? (
                        <ArrayValue value={v} depth={depth + 1} />
                    ) : (
                        <Tree
                            value={v as Record<string, unknown>}
                            depth={depth + 1}
                        />
                    )}
                </div>
            ))}
        </div>
    );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isComplex(v: unknown): boolean {
    return v !== null && typeof v === "object";
}

function formatPrimitive(v: unknown): string {
    if (typeof v === "number") return v.toLocaleString();
    return String(v);
}

const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(s: string) {
    return UUID_RE.test(s);
}

function isIsoDateTime(s: string) {
    return /^\d{4}-\d{2}-\d{2}T/.test(s) && !Number.isNaN(Date.parse(s));
}

function isUrl(s: string) {
    return /^https?:\/\//.test(s);
}

function truncate(s: string, n: number) {
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function formatMoney(n: number) {
    return n.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
    });
}

export const formatRelative = (d: Date): string =>
    formatDistanceToNowStrict(d, { addSuffix: true });

export const formatAbsolute = (d: Date): string => format(d, "PPpp");

export { isUuid, isIsoDateTime };
