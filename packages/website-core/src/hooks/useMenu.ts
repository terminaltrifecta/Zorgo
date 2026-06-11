"use client";

import { MenuStore } from "@zorgo/universal/store";
import type { Category, MenuItem, ItemVariant } from "@zorgo/universal/interfaces";
import { useMemo } from "react";

import { getDefaultVariant } from "../utils/menuUtils";
export const GYRO_BAR_BASE_ITEM_ID = 348
export const GYRO_BAR_PRICE_CENTS = 1499   // hardcode until db has it — $14.99/person
export const GYRO_BAR_ITEM_ID = 348
export const GYRO_BAR_CATEGORY_ID = 231


export function useMenu() {
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);

	// hardcoded base item — swap for db fetch later

	const nonCateringItems: MenuItem[] = useMemo(() => items.filter((item: MenuItem) => {
		const category_id = item.category_id;
		const category = categories.find((category: Category) => category.category_id === category_id);
		return category?.is_catering === null;
	}), [items, categories]);

	const cateringPerPersonItems = useMemo(() =>
		items
			.filter((item: MenuItem) => {
				const category = categories.find(
					(c: Category) => c.category_id === item.category_id,
				);
				return category?.is_catering === true && item.per_person === true;
			})
			.map((baseItem) => {
				const variant = getDefaultVariant(baseItem);
				return {
					...baseItem,
					price_cents: variant?.price ?? null,
				};
			}),
		[items, categories]);

	// add-ons are everything except the base item
	const cateringAddOns = useMemo(() =>
		cateringPerPersonItems.filter(
			item => item.base_item_id !== GYRO_BAR_BASE_ITEM_ID
		),
		[cateringPerPersonItems])

	/*
	two types of catering items we need to track:
	- per-person
	- tray-style

	both will be pulled from menu store
	tray-style will have available item selection rules as to accomodate for
	- pita chip add-on
	- side salad add-on
	- drink add on
	etc
	
	
	
	*/

	return {
		items: nonCateringItems,
		categories,
		cateringPerPersonItems,
		cateringAddOns,
	};
}

