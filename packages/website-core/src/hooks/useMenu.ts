"use client";

import { MenuStore } from "@zorgo/universal/store";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";

export function useMenu() {
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);



	const nonCateringItems = items.filter(
		(item: MenuItem) => !cateringCategoryIds.has(item.category_id),
	);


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
		cateringItems,
		cateringAddOns
	};
}

