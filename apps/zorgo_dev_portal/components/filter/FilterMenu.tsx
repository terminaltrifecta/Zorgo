"use client";

import { useState } from "react";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Plus } from "iconoir-react";
import { AxisEditor } from "./AxisEditor";
import type { FilterAxis } from "./types";

type Props = {
    axes: FilterAxis[];
    onChoose: (key: string, value: string | null) => void;
};

/** "+ Filter" trigger: shows menu of inactive axes; picking one swaps panel to that axis's editor. */
export function FilterMenu({ axes, onChoose }: Props) {
    return (
        <Popover className="relative inline-flex">
            <PopoverButton className="inline-flex items-center gap-1 rounded-full border border-dashed border-faintWhite px-3 py-1 text-sm text-white/60 transition-colors hover:border-white/60 hover:text-white">
                <Plus className="h-3 w-3" />
                Filter
            </PopoverButton>
            <PopoverPanel
                anchor={{ to: "bottom start", gap: 4 }}
                className="z-50 rounded-xl border border-faintWhite bg-lighterBg p-2 shadow-xl outline-none"
            >
                {({ close }) => (
                    <MenuBody
                        axes={axes}
                        onChoose={(key, value) => {
                            onChoose(key, value);
                            close();
                        }}
                    />
                )}
            </PopoverPanel>
        </Popover>
    );
}

function MenuBody({
    axes,
    onChoose,
}: {
    axes: FilterAxis[];
    onChoose: (key: string, value: string | null) => void;
}) {
    const [activeKey, setActiveKey] = useState<string | null>(null);
    const active = activeKey
        ? (axes.find((a) => a.key === activeKey) ?? null)
        : null;

    if (axes.length === 0) {
        return (
            <p className="px-3 py-2 text-sm text-white/40">All filters active.</p>
        );
    }

    if (active) {
        // bool: enabling = setting "1"; no editor needed
        if (active.type === "bool") {
            onChoose(active.key, "1");
            return null;
        }
        return (
            <AxisEditor
                axis={active}
                value={undefined}
                onChange={(value) => onChoose(active.key, value)}
            />
        );
    }

    return (
        <ul className="flex flex-col py-1">
            {axes.map((axis) => (
                <li key={axis.key}>
                    <button
                        type="button"
                        onClick={() => setActiveKey(axis.key)}
                        className="w-full rounded-md px-3 py-2 text-left text-sm text-white/80 transition-colors hover:bg-white/5"
                    >
                        {axis.label}
                    </button>
                </li>
            ))}
        </ul>
    );
}
