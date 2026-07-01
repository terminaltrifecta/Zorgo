"use client";

import { useState, type ReactNode } from "react";
import { NavArrowDown, NavArrowRight } from "iconoir-react";

/** Disclosure section used for trace / stack / raw json blocks in the side panel. */
export function Fold({
    title,
    count,
    defaultOpen = false,
    children,
}: {
    title: string;
    count?: number;
    defaultOpen?: boolean;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(defaultOpen);
    return (
        <div className="flex flex-col gap-2">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="inline-flex items-center gap-2 self-start text-xs uppercase tracking-wide text-white/40 transition-colors hover:text-white"
            >
                {open ? (
                    <NavArrowDown className="h-3 w-3" />
                ) : (
                    <NavArrowRight className="h-3 w-3" />
                )}
                <span>{title}</span>
                {count != null ? (
                    <span className="font-mono text-white/30">({count})</span>
                ) : null}
            </button>
            {open ? <div className="pl-4">{children}</div> : null}
        </div>
    );
}
