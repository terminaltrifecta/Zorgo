// packages/website-core/src/hooks/useMenu.ts
"use client";
import { MenuStore } from "@zorgo/universal/store";
import type { MenuItem } from "@zorgo/universal/interfaces";
import { useMemo } from "react";
import { getDefaultVariant } from "../utils/menuUtils";

export function useMenu() {
	const items = MenuStore(state => state.items)
	const categories = MenuStore(state => state.categories)

	const nonCateringItems: MenuItem[] = useMemo(() =>
		items.filter((item: MenuItem) => {
			const category = categories.find(c => c.category_id === item.category_id)
			return category?.is_catering === null
		}),
		[items, categories])

	const cateringPrimaryItem = useMemo(() => {
		const item = items.find((i: MenuItem) => i.per_person === true) ?? null
		if (!item) return null
		const variant = getDefaultVariant(item)
		return { ...item, price_cents: variant?.price ?? null }
	}, [items])

	// Add-ons: items in a catering category that aren't the primary per-person item.
	// per_person=null means a flat catering add-on (not billed per-person by the primary item count).
	const cateringAddOns = useMemo(() =>
		items
			.filter((item: MenuItem) => {
				const category = categories.find(c => c.category_id === item.category_id)
				return category?.is_catering === true && item.per_person !== true
			})
			.map(item => {
				const variant = getDefaultVariant(item)
				return { ...item, price_cents: variant?.price ?? null }
			}),
		[items, categories])

	return {
		items: nonCateringItems,
		allItems: items,
		categories,
		cateringPrimaryItem,
		cateringAddOns,
	}
}
