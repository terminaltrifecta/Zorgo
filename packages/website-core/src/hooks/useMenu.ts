"use client";

import { MenuStore } from "@zorgo/universal/store";

export function useMenu() {
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);

	return { items, categories };
}
