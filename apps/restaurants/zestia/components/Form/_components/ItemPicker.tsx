import { MenuItem } from "@zorgo-website-core/src";
import { useEffect } from "react";
import { useMemo } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { fmt } from "../utils";
import { getItemDescription } from "@zorgo-website-core/src/utils/menuUtils";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";

type ItemPickerRow = {
    id: number
    name: string
    item: MenuItem
}

function getDefaultItemPriceCents(item: MenuItem) {
    return item.variants[0]?.display_price ?? item.variants[0]?.price ?? 0
}



function getItemPickerRows(items: MenuItem[]): ItemPickerRow[] {
    return items.flatMap((item) => {
        if (item.variants.length > 1) {
            return item.variants.map((variant) => ({
                id: variant.item_id,
                name: variant.name,
                item: { ...item, variants: [variant] },
            }))
        }

        return [{
            id: item.base_item_id,
            name: item.name,
            item,
        }]
    })
}



export default function ItemPickerField({
    items,
    label = "Add-ons",
    required = false,
    getPriceCents = getDefaultItemPriceCents,
    appendedItemIds = [],
}: {
    items: MenuItem[];
    label?: string;
    required?: boolean;
    getPriceCents?: (item: MenuItem) => number;
    /** Item ids always included in selection but not shown as picker rows. */
    appendedItemIds?: number[];
}) {
    const store = useFormStore()
    const selectedItemIds = useStore(store, s => s.values.selectedItemIds)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)
    const fieldError = useStore(store, s => s.fieldErrors.selectedItemIds)
    const appendedItemIdSet = useMemo(() => new Set(appendedItemIds), [appendedItemIds])

    useEffect(() => {
        return registerField({
            name: "selectedItemIds",
            required,
            validate: (value) => {
                if (!required) return null
                return Array.isArray(value) && value.length > 0 ? null : "Please select at least one item."
            },
        })
    }, [registerField, required])

    useEffect(() => {
        if (appendedItemIds.length === 0) return

        const withAppended = [...new Set([...selectedItemIds, ...appendedItemIds])]
        if (withAppended.length !== selectedItemIds.length) {
            setValue("selectedItemIds", withAppended)
        }
    }, [appendedItemIds, selectedItemIds, setValue])

    const pickerRows = useMemo(
        () => getItemPickerRows(items).filter((row) => !appendedItemIdSet.has(row.id)),
        [items, appendedItemIdSet],
    )

    function toggleItem(id: number) {
        const nextValue = selectedItemIds.includes(id)
            ? selectedItemIds.filter((itemId) => itemId !== id)
            : [...selectedItemIds, id]

        setValue("selectedItemIds", [...new Set([...nextValue, ...appendedItemIds])])
        clearError("selectedItemIds")
    }

    return (
        <div className="space-y-2">
            <FieldLabel required={required}>{label}</FieldLabel>
            <FieldError name="selectedItemIds" />
            <div className="space-y-2">
                {pickerRows.map((row) => {
                    const checked = selectedItemIds.includes(row.id)
                    const priceCents = getPriceCents(row.item)
                    const description = row.item.description ?? getItemDescription(row.item)

                    return (
                        <label
                            key={row.id}
                            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border cursor-pointer select-none transition-colors duration-150 ${checked
                                ? "border-zestia-red-500 bg-red-50"
                                : "border-stone-200 hover:border-stone-300"
                                }`}
                        >
                            <div className="flex items-start gap-3 min-w-0">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleItem(row.id)}
                                    className="accent-zestia-red-500 w-4 h-4 shrink-0 mt-0.5"
                                />
                                <div className="min-w-0">
                                    <span className={`text-sm font-semibold ${checked ? "text-zestia-red-500" : "text-stone-600"}`}>
                                        {row.name}
                                    </span>
                                    {description && (
                                        <p className="mt-0.5 text-xs text-stone-500 leading-relaxed">
                                            {description}
                                        </p>
                                    )}
                                </div>
                            </div>
                            {priceCents > 0 && (
                                <span className="text-sm text-stone-400 shrink-0">
                                    +{fmt(priceCents)}/person
                                </span>
                            )}
                        </label>
                    )
                })}
            </div>
        </div>
    )
}
