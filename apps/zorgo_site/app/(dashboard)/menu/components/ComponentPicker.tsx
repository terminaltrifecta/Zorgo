"use client";

import { useMemo, useState } from "react";
import {
  Button,
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Input,
} from "@headlessui/react";
import { Loader2, PlusIcon, Search, X } from "lucide-react";
import type { Component } from "@zorgo";
import { ComponentIngredientStore, LocationStore, supabase } from "@zorgo";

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
  const allComponents = ComponentIngredientStore((state) => state.components);
  const componentTypes = ComponentIngredientStore((state) => state.componentTypes);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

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

  // Show "Create" option whenever the query is non-empty and yields no matches
  const showCreate =
    query.trim().length > 0 && filteredComponents.length === 0;

  const handleSelect = async (option: PickerOption | null) => {
    if (!option) return;

    if (isCreateOption(option)) {
      setCreating(true);
      try {
        const franchiseId = LocationStore.getState().franchiseId;
        const defaultTypeId = componentTypes[0]?.id ?? null;

        const { data, error } = await supabase
          .from("components")
          .insert({
            name: option.name,
            franchise_id: franchiseId,
            component_type_id: defaultTypeId,
          })
          .select()
          .single();

        if (error || !data) {
          console.error("[ComponentPicker] Failed to create component:", error);
          return;
        }

        const newComponent = data as Component;

        // Push to the global component library so it shows up in future searches
        const existing = ComponentIngredientStore.getState().components;
        ComponentIngredientStore.setState({ components: [...existing, newComponent] });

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

  const handleServings = (id: number, value: string) => {
    const num = parseFloat(value);
    onChange(
      components.map((c) =>
        c.id === id
          ? { ...c, servings_per_item: isNaN(num) ? c.servings_per_item : num }
          : c,
      ),
    );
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
          {components.map((component) => (
            <div
              key={component.id}
              className="flex items-center gap-3 rounded-xl bg-lighterBg/60 p-4"
            >
              <div className="flex-1 text-white font-medium truncate">
                {component.name}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-white/50 text-sm">Servings</span>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={component.servings_per_item ?? 1}
                  onChange={(e) => handleServings(component.id, e.target.value)}
                  className="w-20 rounded-lg bg-primaryBg border-2 border-transparent p-2 text-white text-center outline-none focus:border-faintWhite transition-colors"
                />
              </div>
              <Button
                onClick={() => handleRemove(component.id)}
                className="rounded-lg p-2 text-white/40 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
