"use client";

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import FranchiseSalesStore from "@zorgo/universal/store/FranchiseSalesStore";
import type { Lead } from "@zorgo";

type Option = { value: string; label: string; color?: string; avatarUrl?: string | null; sublabel?: string };

type Props = {
    leadId: string;
    field: keyof Lead;
    value: string | null;
    editor: "listbox" | "input";
    options?: Option[];
};

function Avatar({ url, label }: { url?: string | null; label: string }) {
    if (url) return <img src={url} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-full shrink-0 object-cover" />;
    return (
        <span className="w-5 h-5 rounded-full bg-white/10 shrink-0 flex items-center justify-center text-white/50 text-xs font-medium">
            {label[0]?.toUpperCase()}
        </span>
    );
}

export function EditableCell({ leadId, field, value, editor, options = [] }: Props) {
    function commit(next: string | null) {
        FranchiseSalesStore.getState().updateLead(leadId, { [field]: next } as Partial<Lead>);
    }

    if (editor === "listbox") {
        const current = options.find((o) => o.value === value);
        const hasAvatar = current && "avatarUrl" in current;
        return (
            <Listbox value={value} onChange={commit}>
                <div className="relative">
                    <ListboxButton
                        onClick={(e: React.MouseEvent) => e.stopPropagation()}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-opacity hover:opacity-80"
                        style={current?.color ? {
                            color: current.color,
                            backgroundColor: `${current.color}1a`,
                            border: `1px solid ${current.color}40`,
                        } : { color: "rgb(255 255 255 / 0.5)", border: "1px solid rgb(255 255 255 / 0.1)" }}
                    >
                        {hasAvatar && <Avatar url={current.avatarUrl} label={current.label} />}
                        {current?.label ?? "—"}
                    </ListboxButton>
                    <ListboxOptions
                        onClick={(e: React.MouseEvent) => e.stopPropagation()}
                        className="absolute z-10 mt-1 min-w-44 rounded-xl border border-white/10 bg-darkerBg py-1 shadow-lg focus:outline-none"
                    >
                        {options.map((opt) => (
                            <ListboxOption
                                key={opt.value}
                                value={opt.value}
                                className="cursor-pointer px-3 py-2 text-xs hover:bg-white/5 transition-colors flex items-center gap-2"
                            >
                                {opt.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />}
                                {"avatarUrl" in opt && <Avatar url={opt.avatarUrl} label={opt.label} />}
                                <span style={opt.color ? { color: opt.color } : { color: "rgb(255 255 255 / 0.8)" }}>
                                    {opt.label}
                                </span>
                                {opt.sublabel && <span className="text-white/30 ml-auto">{opt.sublabel}</span>}
                            </ListboxOption>
                        ))}
                    </ListboxOptions>
                </div>
            </Listbox>
        );
    }

    return (
        <input
            defaultValue={value ?? ""}
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => commit(e.target.value || null)}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="w-full bg-transparent text-sm text-white/80 outline-none focus:text-white border-b border-transparent focus:border-white/20 transition-colors"
        />
    );
}
