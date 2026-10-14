import type { SupabaseClient } from "@supabase/supabase-js";
import type { Menu, Rule } from "@zorgo/universal";
import { Platforms } from "@zorgo/universal/interfaces";
import { getMenu, getMenuExclusions, ruleOptionDefs } from "@zorgo/universal/utils/menuUtils";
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
			// Behaviors ride along so a catering page can say "about 2½ trays"
			// from the same row the kitchen's brief scales by.
			true,
		);
		const [byVariant, byOption] = await Promise.all([
			getVariantPopularity(supabase, menu),
			getOptionPopularity(supabase, menu),
		]);
		return sortOptionsByPopularity(sortByPopularity(menu, byVariant), byOption);
	});
}

const PAGE = 1000; // PostgREST max_rows — a single select silently truncates past this

/** Every row of a select, paged past max_rows. `id` ordering keeps pages stable. */
async function selectAll<T>(
	page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
	const rows: T[] = [];
	for (let from = 0; ; from += PAGE) {
		const { data, error } = await page(from, from + PAGE - 1);
		if (error) throw error;
		rows.push(...(data ?? []));
		if ((data?.length ?? 0) < PAGE) return rows;
	}
}

/** Total historical order quantity per item_id (variant), for the variants on this menu. */
async function getVariantPopularity(
	supabase: SupabaseClient,
	menu: Menu,
): Promise<Map<number, number>> {
	const itemIds = menu.items.flatMap((item) => item.variants.map((v) => v.item_id));
	if (itemIds.length === 0) return new Map();

	const data = await selectAll<{ item_id: number; quantity: number }>((from, to) =>
		supabase
			.from("order_items")
			.select("item_id, quantity")
			.in("item_id", itemIds)
			.order("order_item_id")
			.range(from, to),
	);

	const byVariant = new Map<number, number>();
	for (const row of data) {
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

/**
 * How many order items picked each rule option, keyed like ruleOptionDefs
 * (`component:<id>` / `item:<id>`). Counted per option, not per rule, so
 * grilled chicken's popularity carries across every item that offers it.
 */
async function getOptionPopularity(
	supabase: SupabaseClient,
	menu: Menu,
): Promise<Map<string, number>> {
	const componentIds = [...new Set(menu.rules.flatMap((r) => r.components ?? []).map((c) => c.component_id))];
	const itemIds = [...new Set(menu.rules.flatMap((r) => r.items ?? []).map((i) => i.item_id))];

	const [components, items] = await Promise.all([
		componentIds.length === 0
			? []
			: selectAll<{ component_id: number }>((from, to) =>
					supabase
						.from("order_item_selected_components")
						.select("component_id")
						.in("component_id", componentIds)
						.order("id")
						.range(from, to),
				),
		itemIds.length === 0
			? []
			: selectAll<{ item_id: number }>((from, to) =>
					supabase
						.from("order_item_selected_items")
						.select("item_id")
						.in("item_id", itemIds)
						.order("id")
						.range(from, to),
				),
	]);

	const byOption = new Map<string, number>();
	const bump = (key: string) => byOption.set(key, (byOption.get(key) ?? 0) + 1);
	for (const row of components) bump(`component:${row.component_id}`);
	for (const row of items) bump(`item:${row.item_id}`);
	return byOption;
}

/**
 * Reorders the options inside each rule (garlic sauce vs. hummus, chicken vs.
 * steak) most-picked first — both the `components`/`items` arrays themselves
 * and their shared sort_index. Some consumers re-sort through ruleOptionDefs
 * at render time, but at least one (the catering page's own buildRuleOptions)
 * trusts raw array order and never looks at sort_index, so the field alone
 * isn't enough — the arrays have to actually be in rank order.
 *
 * buildMenu (getMenu's last step) doesn't deep-clone: `category.rules`,
 * `item.rules` and `variant.rules` are the *same* Rule object references as
 * `menu.rules`, just filtered into more places. Rebuilding only `menu.rules`
 * leaves every one of those other three pointing at the pre-sort object, so a
 * customization picker reading a rule off an item (which is all of them —
 * nothing reads menu.rules directly for display) would still show curated
 * order. One sorted-by-rule_id map, reused everywhere a Rule appears, keeps
 * every reference in sync.
 *
 * Stable over the curated order, so never-picked options keep their relative
 * place. Rule (group) order itself is untouched.
 *
 * ponytail: all-time counts, same caveat as sortByPopularity.
 */
export function sortOptionsByPopularity(menu: Menu, byOption: Map<string, number>): Menu {
	const sortRule = (rule: Rule): Rule => {
		const ranked = ruleOptionDefs(rule).sort(
			(a, b) => (byOption.get(b.key) ?? 0) - (byOption.get(a.key) ?? 0),
		);
		const rank = new Map(ranked.map((def, i) => [def.key, i]));
		const byRank = <T>(key: (t: T) => string) => (a: T, b: T) => rank.get(key(a))! - rank.get(key(b))!;

		return {
			...rule,
			components: rule.components
				?.map((c) => ({ ...c, sort_index: rank.get(`component:${c.component_id}`) }))
				.sort(byRank((c) => `component:${c.component_id}`)),
			items: rule.items
				?.map((i) => ({ ...i, sort_index: rank.get(`item:${i.item_id}`) }))
				.sort(byRank((i) => `item:${i.item_id}`)),
		};
	};

	const byRuleId = new Map(menu.rules.map((rule) => [rule.rule_id, sortRule(rule)]));
	const remap = (rule: Rule) => (rule.rule_id != null && byRuleId.get(rule.rule_id)) || rule;

	return {
		...menu,
		rules: menu.rules.map(remap),
		categories: menu.categories.map((category) => ({
			...category,
			rules: category.rules?.map(remap),
		})),
		items: menu.items.map((item) => ({
			...item,
			rules: item.rules?.map(remap),
			variants: item.variants.map((variant) => ({
				...variant,
				rules: variant.rules?.map(remap),
			})),
		})),
	};
}
