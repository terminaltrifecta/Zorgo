"use client";

import type { PortionScheme } from "@zorgo/universal/schemas";
import { PortionPicker } from "./PortionPicker";
import { CLIENT_ITEM_FORM_SLOTS, type ClientItemFormSlots } from "./classes";

/** The item's cut selector, wrapped in a titled form section. */
export function PortionSection({
    scheme,
    divisions,
    activeSection,
    setActiveSection,
    setDivisions,
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    scheme: PortionScheme;
    divisions: number;
    activeSection: number | null;
    setActiveSection: (section: number | null) => void;
    setDivisions: (divisions: number) => void;
    slots?: ClientItemFormSlots;
}) {
    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>{scheme.name}</h2>
            <PortionPicker
                scheme={scheme}
                divisions={divisions}
                active={activeSection}
                onSelect={setActiveSection}
                onDivisionsChange={setDivisions}
            />
        </div>
    );
}
