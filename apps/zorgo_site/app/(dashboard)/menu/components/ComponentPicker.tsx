"use client";

import { useMemo, useState } from "react";
import {
  Button,
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Input,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from "@headlessui/react";
import { Loader2, MoreVertical, PlusIcon, Search, Settings, X } from "lucide-react";
import type { Component } from "@zorgo";
import { InventoryStore, useModalStore } from "@zorgo";
import { openScalingBehaviorModal } from "@/components/ModalMounter";

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

type CreateOption = { _create: true; name: string };
type PickerOption = Component | CreateOption;

function isCreateOption(o: PickerOption): o is CreateOption {
  return "_create" in o;
}

/* -------------------------------------------------------------------------- */
/*                               ComponentPicker                              */
/* -------------------------------------------------------------------------- */

interface ComponentPickerProps {
  components: Component[];
  onChange: (components: Component[]) => void;
}

export function ComponentPicker({ components, onChange }: ComponentPickerProps) {
  const allComponents = InventoryStore((state) => state.components);
  const componentTypes = InventoryStore((state) => state.componentTypes);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [rawServings, setRawServings] = useState<Record<number, string>>({});

  const filteredComponents = useMemo(() => {
    const alreadyAdded = new Set(components.map((c) => c.id));
    const pool =
      query === ""
        ? allComponents
        : allComponents.filter((c) =>
          c.name.toLowerCase().includes(query.toLowerCase()),
        );
    return pool.filter((c) => !alreadyAdded.has(c.id));
  }, [allComponents, components, query]);

  const showCreate =
    query.trim().length > 0 && filteredComponents.length === 0;

  const handleSelect = async (option: PickerOption | null) => {
    if (!option) return;

    if (isCreateOption(option)) {
      setCreating(true);
      try {
        const newComponent = await InventoryStore.getState().addComponent({
          id: 0,
          name: option.name,
          component_type_id: componentTypes[0]?.id ?? 0,
        });

        if (!newComponent) {
          console.error("[ComponentPicker] Failed to create component");
          return;
        }

        onChange([...components, { ...newComponent, servings_per_item: 1 }]);
      } finally {
        setCreating(false);
        setQuery("");
      }
    } else {
      onChange([...components, { ...option, servings_per_item: 1 }]);
      setQuery("");
    }
  };

  const handleRemove = (id: number) => {
    onChange(components.filter((c) => c.id !== id));
  };

  const handleServings = (id: number, raw: string) => {
    const filtered = raw.replace(/[^0-9.]/g, "").replace(/(\.\d*)\..*/, "$1");
    setRawServings((prev) => ({ ...prev, [id]: filtered }));
    const num = parseFloat(filtered);
    if (!isNaN(num) && num > 0) {
      onChange(components.map((c) => (c.id === id ? { ...c, servings_per_item: num } : c)));
    }
  };

  const handleScalingBehavior = (component: Component) => {
    openScalingBehaviorModal({
      behavior: component.behavior ?? null,
      label: component.name,
      measurementType: component.measurement_type ?? "count",
      displayUnit: component.display_unit ?? "",
      servingWeight: component.serving_weight,
      onSave: ({ behavior, measurementType, displayUnit, servingWeight }) => {
        const store = useModalStore.getState();
        // At call time, ScalingBehaviorModal is still on the stack at index 0;
        // index 1 is the parent modal (ItemVariantModal) whose workingData we update.
        const parentVariant = store.getWorkingData(1) as { components?: Component[] } | undefined;
        const patch = {
          behavior: behavior ?? undefined,
          ...(measurementType !== undefined && { measurement_type: measurementType }),
          ...(displayUnit !== undefined && { display_unit: displayUnit }),
          ...(servingWeight !== undefined && { serving_weight: servingWeight }),
        };
        if (parentVariant) {
          const updatedComponents = (parentVariant.components ?? []).map((c) =>
            c.id === component.id ? { ...c, ...patch } : c,
          );
          store.setWorkingData({ ...parentVariant, components: updatedComponents }, 1);
        } else {
          onChange(components.map((c) => (c.id === component.id ? { ...c, ...patch } : c)));
        }
      },
    });
  };

  return (
    <div className="grid gap-4">
      {/* Search / create combobox */}
      <Combobox
        value={null}
        onChange={handleSelect}
        onClose={() => setQuery("")}
        disabled={creating}
      >
        <div className="relative">
          {creating ? (
            <Loader2 className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white/40 z-10 animate-spin" />
          ) : (
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white/40 z-10 pointer-events-none" />
          )}
          <ComboboxInput
            className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors disabled:opacity-50"
            placeholder={creating ? "Creating…" : "Search components to add…"}
            onChange={(e) => setQuery(e.target.value)}
            displayValue={() => query}
          />
        </div>
        <ComboboxOptions
          anchor="bottom start"
          className="max-h-60 w-[var(--input-width)] overflow-auto rounded-xl bg-primaryBg border-2 border-faintWhite shadow-xl z-[9999] mt-2 [--anchor-gap:8px] text-white"
        >
          {filteredComponents.length === 0 && !showCreate && (
            <div className="p-4 text-white/60">
              {query === ""
                ? "Start typing to search components…"
                : "No results found"}
            </div>
          )}

          {filteredComponents.map((c) => (
            <ComboboxOption
              key={c.id}
              value={c}
              className="flex items-center gap-3 p-4 cursor-pointer data-[focus]:bg-lighterBg/70"
            >
              <PlusIcon className="h-4 w-4 text-white/60 shrink-0" />
              <span className="text-white/90">{c.name}</span>
            </ComboboxOption>
          ))}

          {showCreate && (
            <ComboboxOption
              value={{ _create: true, name: query.trim() } satisfies CreateOption}
              className="flex items-center gap-3 p-4 cursor-pointer data-[focus]:bg-lighterBg/70 border-t border-white/10"
            >
              <PlusIcon className="h-4 w-4 text-white/60 shrink-0" />
              <span className="text-white/90">
                Create &ldquo;
                <span className="font-semibold">{query.trim()}</span>
                &rdquo;
              </span>
            </ComboboxOption>
          )}
        </ComboboxOptions>
      </Combobox>

      {/* Component list */}
      {components.length === 0 ? (
        <p className="text-white/40 text-sm">No components added yet.</p>
      ) : (
        <div className="grid gap-2">
          {components.map((component) => {
            const hasBehavior = !!component.behavior;
            const unitLabel = (() => {
              if (component.measurement_type === "weight") {
                const total = Number(component.serving_weight ?? 0) * (component.servings_per_item ?? 1);
                return `${Number.isInteger(total) ? total : total.toFixed(1)} oz`;
              }
              return component.display_unit || "servings";
            })();
            return (
              <div
                key={component.id}
                className="flex items-center gap-3 rounded-xl bg-lighterBg/60 p-4"
              >
                <div className="flex-1 text-white font-medium truncate">
                  {component.name}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={rawServings[component.id] ?? String(component.servings_per_item ?? 1)}
                    onChange={(e) => handleServings(component.id, e.target.value)}
                    className="w-20 rounded-lg bg-primaryBg border-2 border-transparent p-2 text-white text-center outline-none focus:border-faintWhite transition-colors"
                  />
                  <span className="text-sm text-white/50 min-w-[3rem]">{unitLabel}</span>
                  {hasBehavior && (
                    <button
                      type="button"
                      onClick={() => handleScalingBehavior(component)}
                      className="flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/15 hover:text-white transition-colors"
                      title="Edit component settings"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Scaling
                    </button>
                  )}
                </div>

                <Menu as="div" className="relative">
                  <MenuButton
                    as={Button}
                    className="rounded-lg p-2 text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </MenuButton>
                  <MenuItems
                    anchor="bottom end"
                    className="z-[9999] mt-1 w-52 rounded-xl bg-primaryBg border border-faintWhite shadow-xl overflow-hidden text-sm [--anchor-gap:4px]"
                  >
                    <MenuItem>
                      <button
                        type="button"
                        onClick={() => handleScalingBehavior(component)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-white/80 hover:bg-lighterBg data-[focus]:bg-lighterBg transition-colors text-left"
                      >
                        <Settings className="w-4 h-4 shrink-0" />
                        Edit Component Settings
                      </button>
                    </MenuItem>
                    <MenuItem>
                      <button
                        type="button"
                        onClick={() => handleRemove(component.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 data-[focus]:bg-red-500/10 transition-colors text-left border-t border-white/5"
                      >
                        <X className="w-4 h-4 shrink-0" />
                        Remove
                      </button>
                    </MenuItem>
                  </MenuItems>
                </Menu>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
