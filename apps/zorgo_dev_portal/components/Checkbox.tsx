"use client";

import { Check } from "iconoir-react";

export function Checkbox({ checked, indeterminate, onToggle }: { checked: boolean; indeterminate?: boolean; onToggle: () => void }) {
    return (
        <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onToggle(); }}
            className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors ${
                checked ? "bg-white border-white" : indeterminate ? "bg-white/30 border-white/50" : "border-white/20 hover:border-white/50"
            }`}
        >
            {checked && <Check className="w-2.5 h-2.5 text-black" />}
            {!checked && indeterminate && <span className="w-2 h-px bg-black rounded-full" />}
        </button>
    );
}
