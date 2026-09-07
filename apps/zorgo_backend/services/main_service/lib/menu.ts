import type { SupabaseClient } from "@supabase/supabase-js";
import type { Menu } from "@zorgo/universal";
import { Platforms } from "@zorgo/universal/interfaces";
import { getMenu, getMenuExclusions } from "@zorgo/universal/utils/menuUtils";
import { supabase } from "./clients";
import { cached } from "./cache";

const MENU_TTL = 60 * 60; // 1 hour

/**
 * The menu as a given platform actually sees it — visibility exclusions applied,
 * matching MenuStore.refreshLocalMenu. Prebuilt sites bake this into menu.ts, so
 * any drift here shows up as hidden items flashing on the storefront before the
 * client's own filtered fetch lands.
 *
 * ponytail: exclusions are evaluated at fetch time and cached for MENU_TTL, so a
 * time-windowed visibility rule can be up to an hour stale. Drop the TTL or key it
 * by hour if a franchise leans on narrow time windows.
 */
export function fetchMenu(
	franchiseId: number,
	platform: Platforms = Platforms.Website,
): Promise<Menu> {
	return cached(`menu:${franchiseId}:${platform}`, MENU_TTL, async () => {
		const menu = await getMenu(
			supabase,
			franchiseId,
			await getMenuExclusions(supabase, franchiseId, 0, platform),
		);
		return sortByPopularity(menu, await getVariantPopularity(supabase, menu));
	});
}

/** Total historical order quantity per item_id (variant), for the variants on this menu. */
async function getVariantPopularity(
	supabase: SupabaseClient,
	menu: Menu,
): Promise<Map<number, number>> {
	const itemIds = menu.items.flatMap((item) => item.variants.map((v) => v.item_id));
	if (itemIds.length === 0) return new Map();

	const { data, error } = await supabase
		.from("order_items")
		.select("item_id, quantity")
		.in("item_id", itemIds);

	if (error) throw error;

	const byVariant = new Map<number, number>();
	for (const row of data ?? []) {
		byVariant.set(row.item_id, (byVariant.get(row.item_id) ?? 0) + row.quantity);
	}
	return byVariant;
}

/**
 * Reorders categories and base items by total historical order quantity, most-ordered
 * first — the specialty-pizzas-outsells-subs case. `Array.sort` is stable, so items
 * that have never sold (or tie) keep their curated sort_index position relative to
 * each other; popularity only breaks ties on top of that order, it doesn't erase it.
 * Variant order (small/medium/large) is untouched — that's still priced ascending.
 *
 * ponytail: all-time quantity, no recency decay — a discontinued item's past
 * popularity can outrank a newly-trending one. Add a `time_placed` window on the
 * order_items query if that starts to matter.
 */
export function sortByPopularity(menu: Menu, byVariant: Map<number, number>): Menu {
	const byBaseItem = new Map<number, number>();
	for (const item of menu.items) {
		const total = item.variants.reduce(
			(sum, v) => sum + (byVariant.get(v.item_id) ?? 0),
			0,
		);
		byBaseItem.set(item.base_item_id, total);
	}

	const byCategory = new Map<number, number>();
	for (const item of menu.items) {
		byCategory.set(
			item.category_id,
			(byCategory.get(item.category_id) ?? 0) + (byBaseItem.get(item.base_item_id) ?? 0),
		);
	}

	return {
		...menu,
		categories: [...menu.categories].sort(
			(a, b) => (byCategory.get(b.category_id) ?? 0) - (byCategory.get(a.category_id) ?? 0),
		),
		items: [...menu.items].sort(
			(a, b) => (byBaseItem.get(b.base_item_id) ?? 0) - (byBaseItem.get(a.base_item_id) ?? 0),
		),
	};
}
