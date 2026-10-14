import { SupabaseClient } from "@supabase/supabase-js";
import { getDay, isAfter, isBefore, parse, startOfDay } from "date-fns";
import { SUPABASE_URL } from "../constants";
import {
	BaseItem,
	BaseItemImage,
	Category,
	Component,
	ItemVariant,
	MenuItem,
	Platforms,
	Promotion,
	Rule,
	VisibilityConditionGroupAssignment,
	VisibilityEffect,
} from "../interfaces";
import { csvFormat } from "./misc";
import {
	buildVisibilityEvaluationContext,
	evaluateVisibilityCondition,
} from "./visibilityConditions";

export interface Menu {
	items: MenuItem[];
	categories: Category[];
	components: Component[];
	rules: Rule[];
}

export interface MenuIds {
	baseItemIds: number[];
	categoryIds: number[];
	itemIds: number[];
}

type MenuIdRows = {
	categories: Pick<Category, "category_id">[];
	baseItems: Pick<BaseItem, "base_item_id" | "category_id">[];
	items: Pick<ItemVariant, "item_id" | "base_item_id">[];
};

/**
 * Menu display order: curated `sort_index` first, unset rows after it.
 *
 * `nullsFirst: false` is the load-bearing half. A franchise pins only the few
 * things it cares about and leaves everything else NULL, so nulls have to fall
 * to the bottom where the tiebreak column (name, or price for variants) sorts
 * them — otherwise the unpinned majority would sit above the curated rows.
 */
const ORDER_CURATED = { ascending: true, nullsFirst: false } as const;

/** Sorts last, so an unset sort_index yields to whatever the caller tiebreaks on. */
const UNSORTED = Number.MAX_SAFE_INTEGER;

/**
 * The in-memory half of ORDER_CURATED, for rows Postgres can't order for us: a
 * rule's options are one list to the customer but live in two tables
 * (rule_items, rule_components), and their display names sit a join further out
 * on items/components, which PostgREST can't order an embed by.
 */
function byCuratedThenName(
	a: { sort_index?: number | null; name: string },
	b: { sort_index?: number | null; name: string },
): number {
	const delta = (a.sort_index ?? UNSORTED) - (b.sort_index ?? UNSORTED);
	return delta !== 0 ? delta : a.name.localeCompare(b.name);
}

export async function getMenu(
	supabase: SupabaseClient,
	franchiseId: number,
	exclusions: MenuIds = emptyMenuExclusions(),
	useBehaviors = false,
): Promise<Menu> {
	const categories = await getCategories(
		supabase,
		franchiseId,
		exclusions.categoryIds,
	);

	if (categories.length === 0) {
		return buildMenu([], [], [], [], []);
	}

	const baseItems = await getBaseItems(
		supabase,
		franchiseId,
		exclusions.baseItemIds,
		categories,
	);

	if (baseItems.length === 0) {
		return buildMenu([], [], categories, [], []);
	}

	const items = await getItems(supabase, baseItems, exclusions.itemIds);
	const components = await getComponents(supabase, items, useBehaviors);
	const rules = await getRules(supabase, baseItems, categories, items, useBehaviors);

	return buildMenu(items, baseItems, categories, components, rules);
}

export async function getCateringBaseItemIds(
	supabase: SupabaseClient,
	franchiseId: number,
): Promise<number[]> {
	const { data: categories } = await supabase
		.from("categories")
		.select("category_id")
		.eq("franchise_id", franchiseId)
		.eq("is_catering", true)
		.throwOnError();

	if (!categories || categories.length === 0) {
		return [];
	}

	const { data } = await supabase
		.from("base_items")
		.select("base_item_id")
		.eq("franchise_id", franchiseId)
		.in("category_id", categories.map((category) => category.category_id))
		.throwOnError();
	return data.map((row) => row.base_item_id);
}

/**
 * Attaches targeted promotions to menu cards without mutating the menu.
 * Order-wide promos intentionally stay out of menu display pricing.
 */
export function fitPromosToMenu(
	menu: Menu,
	activePromotions: Promotion[],
): Menu {
	const categoryPromoIds = new Map<number, number>();
	const getDisplayPrice = (price: number, promo: Promotion) => {
		if (promo.promotion_type_id === 1) {
			return Math.max(0, Math.floor(price * (1 - promo.discount_value / 100)));
		}
		if (promo.promotion_type_id === 2) {
			return Math.max(0, price - promo.discount_value);
		}
		return price;
	};

	const items = menu.items.map((item) => {
		// Bulk discount promos (quantity-dependent sigmoid) attach to the item but never set a fixed display_price
		const bulkPromo = activePromotions.find((promo) => {
			if (!promo.is_active || promo.id == null || !promo.discount_target_ids?.length || !promo.min_purchase_quantity) return false;
			const targets = promo.discount_target_ids;
			return (
				(promo.discount_target_type === "category" && targets.includes(item.category_id)) ||
				(promo.discount_target_type === "item" && targets.includes(item.base_item_id))
			);
		});

		let itemPromoId: number | undefined = bulkPromo?.id;

		const variants = item.variants.map((variant) => {
			let bestPromo: Promotion | undefined;
			let bestDisplayPrice = variant.price;

			for (const promo of activePromotions) {
				if (
					!promo.is_active ||
					promo.id == null ||
					!promo.discount_target_ids?.length ||
					promo.min_purchase_amount ||   // order-level threshold — shown via modal, not baked into menu price
					promo.min_purchase_quantity    // quantity-dependent — handled above, no fixed display_price
				) {
					continue;
				}

				const targets = promo.discount_target_ids;
				const applies =
					(promo.discount_target_type === "category" &&
						targets.includes(item.category_id)) ||
					(promo.discount_target_type === "item" &&
						targets.includes(item.base_item_id)) ||
					(promo.discount_target_type === "item_variant" &&
						targets.includes(variant.item_id));

				if (!applies) continue;

				const displayPrice = getDisplayPrice(variant.price, promo);
				if (displayPrice < bestDisplayPrice) {
					bestPromo = promo;
					bestDisplayPrice = displayPrice;
				}
			}

			if (!bestPromo || bestDisplayPrice >= variant.price) {
				return variant;
			}

			itemPromoId ??= bestPromo.id!;
			if (bestPromo.discount_target_type === "category") {
				categoryPromoIds.set(item.category_id, bestPromo.id!);
			}

			return {
				...variant,
				active_promo_id: bestPromo.id!,
				display_price: bestDisplayPrice,
			};
		});

		return { ...item, variants, active_promo_id: itemPromoId };
	});

	const categories = menu.categories.map((category) => {
		const { active_promo_id, ...cleanCategory } = category;
		void active_promo_id;

		const promoId = categoryPromoIds.get(cleanCategory.category_id);

		return promoId == null
			? cleanCategory
			: { ...cleanCategory, active_promo_id: promoId };
	});

	return {
		...menu,
		items,
		categories,
	};
}

export async function getMenuExclusions(
	supabase: SupabaseClient,
	franchiseId: number,
	locationId: number,
	platform: Platforms,
): Promise<MenuIds> {
	void locationId;

	const menuIds = await getMenuIds(supabase, franchiseId);
	const activeAssignments = await getActiveVisibilityAssignments(
		supabase,
		franchiseId,
		platform,
	);

	if (activeAssignments.length === 0) {
		return emptyMenuExclusions();
	}

	const categoryEffects = buildTargetEffectMap(
		activeAssignments,
		(assignment) => assignment.category_id,
	);
	const baseItemEffects = buildTargetEffectMap(
		activeAssignments,
		(assignment) => assignment.base_item_id,
	);
	const itemEffects = buildTargetEffectMap(
		activeAssignments,
		(assignment) => assignment.item_id,
	);

	const baseItemById = new Map(
		menuIds.baseItems.map((baseItem) => [baseItem.base_item_id, baseItem]),
	);
	const itemById = new Map(menuIds.items.map((item) => [item.item_id, item]));

	const isCategoryIncluded = (categoryId: number) =>
		categoryEffects.get(categoryId) !== "exclude";

	const isBaseItemIncluded = (baseItemId: number) => {
		const effect = baseItemEffects.get(baseItemId);
		if (effect === "include") return true;
		if (effect === "exclude") return false;

		const categoryId = baseItemById.get(baseItemId)?.category_id;
		return categoryId == null || isCategoryIncluded(categoryId);
	};

	const isItemIncluded = (itemId: number): boolean => {
		const effect = itemEffects.get(itemId);
		if (effect === "include") return true;
		if (effect === "exclude") return false;

		const item = itemById.get(itemId);
		if (item?.base_item_id == null) return true;

		return isBaseItemIncluded(item.base_item_id);
	};

	const includedItems = new Set(
		menuIds.items
			.filter((item) => isItemIncluded(item.item_id))
			.map((item) => item.item_id),
	);
	const includedBaseItems = new Set(
		menuIds.baseItems
			.filter((baseItem) => isBaseItemIncluded(baseItem.base_item_id))
			.map((baseItem) => baseItem.base_item_id),
	);

	for (const item of menuIds.items) {
		if (includedItems.has(item.item_id) && item.base_item_id != null) {
			includedBaseItems.add(item.base_item_id);
		}
	}

	const includedCategories = new Set(
		menuIds.categories
			.filter((category) => isCategoryIncluded(category.category_id))
			.map((category) => category.category_id),
	);

	for (const baseItem of menuIds.baseItems) {
		if (includedBaseItems.has(baseItem.base_item_id)) {
			includedCategories.add(baseItem.category_id);
		}
	}

	return {
		categoryIds: menuIds.categories
			.map((category) => category.category_id)
			.filter((categoryId) => !includedCategories.has(categoryId)),
		baseItemIds: menuIds.baseItems
			.map((baseItem) => baseItem.base_item_id)
			.filter((baseItemId) => !includedBaseItems.has(baseItemId)),
		itemIds: menuIds.items
			.map((item) => item.item_id)
			.filter((itemId) => !includedItems.has(itemId)),
	};
}

export function getNameFromId(
	id: number,
	type: "category" | "item" | "item_variant",
	menu: Partial<Menu>,
): string {
	if (type === "category") {
		const category = menu.categories?.find(
			(category) => category.category_id === id,
		);

		if (category?.name) {
			return category.name;
		}
	} else if (type === "item") {
		const item = menu.items?.find((item: any) => item.base_item_id === id);

		if (item?.name) {
			return item.name;
		}
	} else if (type === "item_variant") {
		const item = menu.items?.find((item: any) =>
			item.variants.find((variant: any) => variant.item_id === id),
		);

		if (item?.name) {
			return item.name;
		}
	}

	return id.toString(); // default to showing the item id
}

function emptyMenuExclusions(): MenuIds {
	return {
		categoryIds: [],
		baseItemIds: [],
		itemIds: [],
	};
}

async function getMenuIds(
	supabase: SupabaseClient,
	franchiseId: number,
): Promise<MenuIdRows> {
	const { data: categories, error: categoriesError } = await supabase
		.from("categories")
		.select("category_id")
		.eq("franchise_id", franchiseId);

	if (categoriesError) {
		throw categoriesError;
	}

	const { data: baseItems, error: baseItemsError } = await supabase
		.from("base_items")
		.select("base_item_id, category_id")
		.eq("franchise_id", franchiseId);

	if (baseItemsError) {
		throw baseItemsError;
	}

	const baseItemIds = (baseItems ?? []).map((item) => item.base_item_id);
	const { data: items, error: itemsError } =
		baseItemIds.length > 0
			? await supabase
				.from("items")
				.select("item_id, base_item_id")
				.in("base_item_id", baseItemIds)
			: { data: [], error: null };

	if (itemsError) {
		throw itemsError;
	}

	return {
		categories: categories ?? [],
		baseItems: baseItems ?? [],
		items: items ?? [],
	};
}

async function getActiveVisibilityAssignments(
	supabase: SupabaseClient,
	franchiseId: number,
	platform: Platforms,
): Promise<VisibilityConditionGroupAssignment[]> {
	const { data, error } = await supabase
		.from("visibility_condition_group_assignments")
		.select("*, visibility_condition_groups (*)")
		.eq("visibility_condition_groups.franchise_id", franchiseId)
		.eq("visibility_condition_groups.platform", platform);

	if (error || !data) {
		return [];
	}

	const context = buildVisibilityEvaluationContext({ platform });

	return (data as VisibilityConditionGroupAssignment[]).filter((assignment) => {
		const group = assignment.visibility_condition_groups;

		if (!group?.condition || group.platform !== context.platform) {
			return false;
		}

		try {
			return evaluateVisibilityCondition(group.condition, context);
		} catch {
			return false;
		}
	});
}

function buildTargetEffectMap(
	assignments: VisibilityConditionGroupAssignment[],
	selector: (
		assignment: VisibilityConditionGroupAssignment,
	) => number | null | undefined,
): Map<number, VisibilityEffect> {
	const effectsByTarget = new Map<number, VisibilityEffect[]>();

	for (const assignment of assignments) {
		const targetId = selector(assignment);
		if (targetId == null) continue;

		effectsByTarget.set(targetId, [
			...(effectsByTarget.get(targetId) ?? []),
			assignment.effect,
		]);
	}

	return new Map(
		Array.from(effectsByTarget.entries()).map(([targetId, effects]) => [
			targetId,
			effects.includes("exclude") ? "exclude" : "include",
		]),
	);
}

async function getCategories(
	supabase: SupabaseClient,
	franchiseId: number,
	excludedIds?: number[],
): Promise<Category[]> {
	let categoriesQuery = supabase
		.from("categories")
		.select("*")
		.eq("franchise_id", franchiseId)
		.order("sort_index", ORDER_CURATED)
		.order("name", ORDER_CURATED);

	if (excludedIds && excludedIds.length > 0) {
		categoriesQuery = categoriesQuery.not(
			"category_id",
			"in",
			csvFormat(excludedIds),
		);
	}

	const { data: categories, error: categoriesError } = await categoriesQuery;

	if (categoriesError) {
		throw categoriesError;
	}

	return categories ?? [];
}

async function getBaseItems(
	supabase: SupabaseClient,
	franchiseId: number,
	excludedIds?: number[],
	categories?: Category[],
): Promise<BaseItem[]> {
	if (categories && categories.length === 0) {
		return [];
	}

	let baseItemsQuery = supabase
		.from("base_items")
		.select("*")
		.eq("franchise_id", franchiseId)
		.order("sort_index", ORDER_CURATED)
		.order("name", ORDER_CURATED);

	if (excludedIds && excludedIds.length > 0) {
		baseItemsQuery = baseItemsQuery.not(
			"base_item_id",
			"in",
			csvFormat(excludedIds),
		);
	}

	if (categories) {
		baseItemsQuery = baseItemsQuery.in(
			"category_id",
			categories.map((category) => category.category_id),
		);
	}

	const { data: baseItems, error: baseItemsError } = await baseItemsQuery;

	if (baseItemsError) {
		throw baseItemsError;
	}

	if (!baseItems || baseItems.length === 0) {
		return [];
	}

	const { data: images, error: imagesError } = await supabase
		.from("base_item_images")
		.select("*")
		.in(
			"base_item_id",
			baseItems.map((baseItem) => baseItem.base_item_id),
		)
		.order("sort_index", { ascending: true })
		.order("image_id", { ascending: true });

	if (imagesError) {
		throw imagesError;
	}

	return attachImages(baseItems, images ?? []);
}

/**
 * Group images onto their base items. `images` must already be in the order
 * callers should see them (sort_index, then image_id) — grouping preserves it,
 * so every render site can take `images[0]` as the primary image.
 */
export function attachImages<T extends { base_item_id: number }>(
	baseItems: T[],
	images: BaseItemImage[],
): Array<T & { images: BaseItemImage[] }> {
	const byBaseItemId = new Map<number, BaseItemImage[]>();
	for (const image of images) {
		const group = byBaseItemId.get(image.base_item_id);
		if (group) group.push(image);
		else byBaseItemId.set(image.base_item_id, [image]);
	}

	return baseItems.map((baseItem) => ({
		...baseItem,
		images: byBaseItemId.get(baseItem.base_item_id) ?? [],
	}));
}

export function menuImageUrl(
	image?: BaseItemImage | null,
	absolute = false,
): string | null {
	if (!image) return null;
	if (image.local_key && !absolute) return `/images/items/${image.local_key}`;
	const path = image.processed_path ?? image.raw_path;
	if (!path) return null;
	return `${SUPABASE_URL}/storage/v1/object/public/product-images/${path}`;
}

async function getItems(
	supabase: SupabaseClient,
	baseItems: BaseItem[],
	excludedIds?: number[],
): Promise<ItemVariant[]> {
	if (baseItems && baseItems.length === 0) {
		return [];
	}

	// the scheme rides along so the prebuilt menu carries it — no runtime fetch
	// on the item page just to know how a pizza can be cut
	//
	// Price, not name, is the tiebreak: variants are usually sizes, and sorting
	// those alphabetically reads "Large, Medium, Small".
	let itemsQuery = supabase
		.from("items")
		.select("*, portion_scheme:portion_schemes(*)")
		.in(
			"base_item_id",
			baseItems.map((baseItem) => baseItem.base_item_id),
		)
		.order("sort_index", ORDER_CURATED)
		.order("price", ORDER_CURATED);

	if (excludedIds && excludedIds.length > 0) {
		itemsQuery = itemsQuery.not("item_id", "in", csvFormat(excludedIds));
	}

	const { data: items, error: itemsError } = await itemsQuery;

	if (itemsError) {
		throw itemsError;
	}

	return items ?? [];
}

export async function getComponents(
	supabase: SupabaseClient,
	items: ItemVariant[] | number[],
	useBehaviors = false,
): Promise<Component[]> {
	const itemIds = items.length > 0 && typeof items[0] === "number"
		? (items as number[])
		: (items as ItemVariant[]).map((item) => item.item_id);

	if (itemIds.length === 0) {
		return [];
	}

	const select = useBehaviors
		? "components(*), item_id, servings_per_item, behavior_id, component_quantity_behaviors(headcount_threshold, starting_amount, step_size, step_interval, maximum)"
		: "components(*), item_id, servings_per_item";

	const { data: components } = await supabase
		.from("item_components")
		.select(select)
		.in("item_id", itemIds)
		.throwOnError();

	return components.map((component: any) => ({
		servings_per_item: component.servings_per_item,
		is_base: component.components?.is_base,
		serving_weight: component.components?.serving_weight,
		display_unit: component.components?.display_unit ?? undefined,
		component_type_id: component.components?.component_type_id,
		id: component.components?.id,
		name: component.components?.name,
		item_id: component.item_id,
		...(useBehaviors && { behavior: component.component_quantity_behaviors ?? undefined }),
	}));
}

/**
 * A rule's options — components and items — as one keyed list. The key is what
 * `portionKey` builds on and what `weightedUpcharges` prices, so the picker and
 * the server's repricing read option prices through this same function.
 *
 * The two tables share one `sort_index` sequence, so a rule that mixes them
 * interleaves rather than always putting every component ahead of every item.
 */
export function ruleOptionDefs(rule: Rule) {
	return [
		...(rule.components ?? []).map((c) => ({
			key: `component:${c.component_id}`,
			id: c.component_id,
			type: "component" as const,
			name: c.name,
			basePrice: c.upcharge_price || 0,
			description: c.description,
			sort_index: c.sort_index ?? null,
		})),
		...(rule.items ?? []).map((i) => ({
			key: `item:${i.item_id}`,
			id: i.item_id,
			type: "item" as const,
			name: i.name,
			basePrice: i.upcharge_price || 0,
			description: i.description,
			sort_index: i.sort_index ?? null,
		})),
	].sort(byCuratedThenName);
}

/**
 * Rules attach at item, base-item, or category level; `ruleIds` fetches them by
 * primary key instead, for when you already hold the ids (repricing an order's
 * selections server-side).
 */
export async function getRules(
	supabase: SupabaseClient,
	baseItems?: BaseItem[],
	categories?: Category[],
	items?: ItemVariant[],
	useBehaviors = false,
	ruleIds?: number[],
): Promise<Rule[]> {
	const itemIds = items?.map((item) => item.item_id) ?? [];
	const baseItemIds = baseItems?.map((baseItem) => baseItem.base_item_id) ?? [];
	const categoryIds = categories?.map((category) => category.category_id) ?? [];

	if (
		itemIds.length === 0 &&
		baseItemIds.length === 0 &&
		categoryIds.length === 0 &&
		!ruleIds?.length
	) {
		return [];
	}

	const orFilter = [
		`item_id.in.(${itemIds.length > 0 ? itemIds.join(",") : -1})`,
		`base_item_id.in.(${baseItemIds.length > 0 ? baseItemIds.join(",") : -1})`,
		`category_id.in.(${categoryIds.length > 0 ? categoryIds.join(",") : -1})`,
		...(ruleIds?.length ? [`rule_id.in.(${ruleIds.join(",")})`] : []),
	].join(",");

	const behaviorSelect = useBehaviors
		? "component_quantity_behaviors(headcount_threshold, starting_amount, step_size, step_interval, maximum)"
		: null;

	const ruleComponentsSelect = [
		"component_id, upcharge_price, sort_index, components(name, description, serving_weight)",
		behaviorSelect,
	].filter(Boolean).join(", ");

	const ruleItemsSelect = [
		"item_id, upcharge_price, sort_index, items(item_id, name, description)",
		behaviorSelect,
	].filter(Boolean).join(", ");

	const { data: ruleData, error: rulesError } = await supabase
		.from("item_rules")
		.select(
			`
        rule_id,
        category_id,
        item_id,
        base_item_id,
        group_name,
        min_selection,
        max_selection,
        included_quantity,
        is_portionable,
        sort_index,
        rule_components (${ruleComponentsSelect}),
        rule_items (${ruleItemsSelect})
    `,
		)
		.or(orFilter)
		// rule_id, not group_name: alphabetical rule groups ("Choose a protein"
		// before "Select two sides") is noise, so an unpinned rule falls back to
		// the order it was created in.
		.order("sort_index", ORDER_CURATED)
		.order("rule_id", ORDER_CURATED);

	if (rulesError) {
		throw rulesError;
	}

	return (ruleData ?? []).map((rule: any) => ({
		rule_id: rule.rule_id,
		group_name: rule.group_name,
		min_selection: rule.min_selection,
		max_selection: rule.max_selection,
		included_quantity: rule.included_quantity,
		is_portionable: rule.is_portionable,
		category_id: rule.category_id,
		item_id: rule.item_id,
		base_item_id: rule.base_item_id,
		sort_index: rule.sort_index ?? null,

		// Sorted here rather than in the query because the display name lives on
		// the joined components/items row. Every caller that renders these arrays
		// straight — the legacy customization modals, a site's server-rendered
		// item page — inherits the order without touching its own code.
		components: (rule.rule_components ?? [])
			.map((component: any) => ({
				component_id: component.component_id,
				upcharge_price: component.upcharge_price ?? 0,
				name: component.components?.name ?? "",
				description: component.components?.description ?? undefined,
				serving_weight: component.components?.serving_weight ?? undefined,
				sort_index: component.sort_index ?? null,
				...(useBehaviors && { behavior: component.component_quantity_behaviors ?? undefined }),
			}))
			.sort(byCuratedThenName),

		items: (rule.rule_items ?? [])
			.map((item: any) => ({
				item_id: item.item_id,
				name: item.items?.name ?? "",
				description: item.items?.description ?? undefined,
				upcharge_price: item.upcharge_price ?? 0,
				sort_index: item.sort_index ?? null,
				...(useBehaviors && { behavior: item.component_quantity_behaviors ?? undefined }),
			}))
			.sort(byCuratedThenName),
	}));
}

function buildMenu(
	items: ItemVariant[],
	baseItems: BaseItem[],
	categories: Category[],
	components: Component[],
	rules: Rule[],
): Menu {
	const menu: Menu = {
		items: [],
		categories: [],
		rules,
		components,
	};

	menu.items = baseItems.map((baseItem) => {
		const categoryRules = rules.filter((rule) => rule.category_id === baseItem.category_id);
		const baseItemRules = rules.filter((rule) => rule.base_item_id === baseItem.base_item_id);
		const category = categories.find((c) => c.category_id === baseItem.category_id);
		return {
			...baseItem,
			is_catering: category?.is_catering ?? false,
			variants: items
				.filter((item) => item.base_item_id === baseItem.base_item_id)
				.map((item) => ({
					...item,
					components: components.filter(
						(component) => component.item_id === item.item_id,
					),
					rules: [
						...categoryRules,
						...baseItemRules,
						...rules.filter((rule) => rule.item_id === item.item_id),
					],
				})),
			rules: baseItemRules,
		};
	});

	menu.categories = categories.map((category) => ({
		...category,
		rules: rules.filter((rule) => rule.category_id === category.category_id),
	}));

	return menu;
}

export function getBaseItemFromVariant(
	menu: MenuItem[],
	variant: ItemVariant,
	baseItemId?: number,
): MenuItem | undefined {
	if (baseItemId != null) {
		return menu.find((i) => i.base_item_id === baseItemId);
	}
	return menu.find((i) => i.variants.some((v) => v.item_id === variant.item_id));
}

export function getMenuItemByVariantId(menu: MenuItem[], variantId: number): MenuItem | undefined {
	return menu.find((item) =>
		item.variants?.some((v) => v.item_id === variantId)
	);
}

export function filterBySchedule(
	promos: Promotion[],
	platform: Platforms,
	locationId: number | undefined,
	now: Date = new Date(),
): Promotion[] {
	return promos.filter((promo) => {
		if (promo.start_date && new Date(promo.start_date) > now) return false;
		if (promo.end_date && new Date(promo.end_date) < now) return false;

		if (promo.platforms && promo.platforms.length > 0) {
			if (!promo.platforms.includes(platform)) return false;
		}

		if (!promo.is_automatic) return false;

		if (promo.location_id != null && locationId !== undefined) {
			if (promo.location_id !== locationId) return false;
		} else if (promo.location_id != null && locationId === undefined) {
			return false;
		}

		if (promo.schedule_details_json) {
			const { interval, days, start_time, end_time } =
				promo.schedule_details_json;

			if (interval === "weekly" && days && !days.includes(getDay(now) + 1)) {
				return false;
			}

			const dayStart = startOfDay(now);
			if (start_time && isBefore(now, parse(start_time, "HH:mm", dayStart))) {
				return false;
			}
			if (end_time && isAfter(now, parse(end_time, "HH:mm", dayStart))) {
				return false;
			}
		}

		return true;
	});
}

export async function getActivePromotions(
	supabase: SupabaseClient,
	franchiseId: number,
	platform: Platforms,
	locationId?: number,
): Promise<Promotion[]> {
	const { data, error } = await supabase
		.from("promotions")
		.select("*")
		.eq("is_active", true)
		.eq("franchise_id", franchiseId);

	if (error) throw error;

	return filterBySchedule((data || []) as Promotion[], platform, locationId);
}
