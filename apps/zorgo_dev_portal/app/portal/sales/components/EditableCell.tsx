"use client";

import { FieldListbox, type FieldListboxOption } from "@zorgo/universal/components";
import SalesStore from "@zorgo/universal/store/SalesStore";
import type { Lead } from "@zorgo";

type Props = {
    leadId: string;
    field: keyof Lead;
    value: string | null;
    editor: "listbox" | "input";
    options?: FieldListboxOption[];
};

export function EditableCell({ leadId, field, value, editor, options = [] }: Props) {
    function commit(next: string | null) {
        SalesStore.getState().updateLead(leadId, { [field]: next } as Partial<Lead>);
    }

    if (editor === "listbox") {
        return <FieldListbox value={value} onChange={commit} options={options} />;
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
