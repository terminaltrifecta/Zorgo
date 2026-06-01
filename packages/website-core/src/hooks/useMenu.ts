"use client";

import { MenuStore } from "@zorgo/universal/store";
import type { Category, MenuItem, ItemVariant } from "@zorgo/universal/interfaces";
import { useMemo } from "react";

export function useMenu() {
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);


	const nonCateringItems: MenuItem[] = useMemo(() => items.filter((item: MenuItem) => {
		const category_id = item.category_id;
		const category = categories.find((category: Category) => category.category_id === category_id);
		return category?.is_catering === null;
	}), [items, categories]);

	const cateringTrayStyleItems: MenuItem[] = useMemo(() => items.filter((item: MenuItem) => {
		const category_id = item.category_id;
		const category = categories.find((category: Category) => category.category_id === category_id);
		return category?.is_catering === true && item.per_person === false;
	}), [items, categories]);

	const cateringPerPersonItems: MenuItem[] = useMemo(() => items.filter((item: MenuItem) => {
		const category_id = item.category_id;
		const category = categories.find((category: Category) => category.category_id === category_id);
		return category?.is_catering === true && item.per_person === true;
	}), [items, categories]);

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
		cateringTrayStyleItems,
		cateringPerPersonItems,
	};
}

