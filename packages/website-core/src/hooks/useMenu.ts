"use client";

import { MenuStore } from "@zorgo/universal/store";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";

export function useMenu() {
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);
	const cateringCategoryIds = new Set(
		categories
			.filter((category: Category) => category.is_catering)
			.map((category: Category) => category.category_id),
	);

	const nonCateringCategories = categories.filter(
		(category: Category) => !category.is_catering,
	);
	const nonCateringItems = items.filter(
		(item: MenuItem) => !cateringCategoryIds.has(item.category_id),
	);

	return { items: nonCateringItems, categories: nonCateringCategories };
}

export function useGetCateringMenu() {
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);
	const cateringCategories = categories.filter(
		(category: Category) => category.is_catering,
	);
	const cateringCategoryIds = new Set(
		cateringCategories.map((category: Category) => category.category_id),
	);
	const cateringItems = items.filter((item: MenuItem) =>
		cateringCategoryIds.has(item.category_id),
	);

	return { items: cateringItems, categories: cateringCategories };
}
