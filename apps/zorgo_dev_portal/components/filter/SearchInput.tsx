"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "iconoir-react";
import type { FilterAxis } from "./types";

type Props = {
    axis: Extract<FilterAxis, { type: "text" }>;
    value: string | undefined;
    onChange: (value: string | null) => void;
};

/** Inline text input for `text` axes. Debounced URL writes so each keystroke doesn't thrash history. */
export function SearchInput({ axis, value, onChange }: Props) {
    const [local, setLocal] = useState(value ?? "");
    const lastWrittenRef = useRef(value ?? "");

    // sync local from URL when it changes externally (e.g., chip clear, navigation)
    useEffect(() => {
        const v = value ?? "";
        if (v !== lastWrittenRef.current) {
            setLocal(v);
            lastWrittenRef.current = v;
        }
    }, [value]);

    // debounce writes to URL
    useEffect(() => {
        if (local === (value ?? "")) return;
        const t = setTimeout(() => {
            lastWrittenRef.current = local;
            onChange(local.trim() || null);
        }, 250);
        return () => clearTimeout(t);
    }, [local, value, onChange]);

    return (
        <div className="relative inline-flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3 w-3 text-white/40" />
            <input
                type="text"
                value={local}
                onChange={(e) => setLocal(e.target.value)}
                placeholder={axis.placeholder ?? axis.label}
                className="w-56 rounded-full border border-faintWhite bg-lighterBg py-1 pl-8 pr-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-white/60"
            />
        </div>
    );
}
