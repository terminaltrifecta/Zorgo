"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StripeElementsOptions } from "@stripe/stripe-js";
import {
	CartStore,
	LocationStore,
	MenuStore,
	PaymentStore,
	PromotionStore,
	RecommendationStore,
	WebsiteCoreStore,
	useCartTotals,
	useModalStore,
	type ModalInstance,
} from "../store";
import {
	calculateItemPrice,
	calculateOrderSubtotal,
	calculatePromoDiscount,
} from "../utils/priceUtils";
import type { Menu } from "../utils/menuUtils";
import { getRuleSelectionMessage } from "../utils/orderUtils";
import {
	collapseWholeKeys,
	divisionsFor,
	parsePortion,
	parsePortionKey,
	portionKey,
	portionWeight,
	remapPortion,
	weightedUpcharges,
} from "../utils/portionUtils";
import {
	Platforms,
	type Category,
	type Customer,
	type ItemVariant,
	type Location,
	type MenuItem,
	type Order,
	type OrderComponent,
	type OrderItem,
	type RecommendationRequest,
	type RecommendationResult,
	type RecommendationStrategy,
	type Promotion,
	type Rule,
	type RuleComponent,
	type RuleItem,
	type RuleSelection,
	type Selection,
	type CustomizationOption,
	type CustomizationRule,
} from "../interfaces";
export { Platforms };

import { parseUtmParams, getOrCreateSessionId } from "../utils/trackingUtils";
import { createLog, type EventRow } from "../log";
import { website } from "../log/events";

/*
TODO LIST:

- condense useCanvasGestures and useKDSOrders into this file
- give react native apps a more graceful boot mechanism like next
- move ruleOptionDefs to menu utils
- eliminate useCateringConfig and delete references to catering bullshit in the cart store
(next pass at zorgo/next will include catering mechanisms)
- bring useCustomer to a point where it can
1. auto hydrate customer based on anon id
2. fetch recs asap
3. embed tracking
4. embed other options idk

*/



/*
for how different apps will handle their own booting flow
pos kiosk kds, for example, still use providers and wont need to
register anything in setZorgoBoot

next apps rely on a new pattern that has no provider (see Zorgo/packages/next/src/index.ts)
and inject store mounting logic into the boot function
*/
let bootFn: () => Promise<void> = () => Promise.resolve();
export function setZorgoBoot(fn: () => Promise<void>) {
	bootFn = fn;
}

function useZorgoBoot() {
	useEffect(() => {
		bootFn().catch(console.error);
	}, []);
}


// useTracking relies on usePathname which is a next dependency
// being that this file should be as universal as possible, actual hook is
// injected in Zorgo/packages/next/src/index.ts
let usePathnameImpl: () => string = () => typeof window === "undefined" ? "/" : window.location.pathname;
export function setZorgoPathnameHook(fn: () => string) {
	usePathnameImpl = fn;
}


/**
 * Modal stack control + usage. Consumers call `open(type, props)` to push a
 * modal; the app's ModalHost renders whatever's on top via its registry map.
 * `type` is a plain string keyed to that registry — no coupling here.
 *
 * @example
 * const { open } = useModal();
 * open("ITEM_MODAL", { itemId });
 */
export function useModal() {
	const stack = useModalStore((s) => s.stack);
	const current = stack[stack.length - 1] ?? null;

	return {
		current, // top of stack, or null
		isOpen: stack.length > 0,
		depth: stack.length,

		open: (
			type: string,
			props?: unknown,
			displayStyle?: ModalInstance["displayStyle"],
		) => useModalStore.getState().openModal({ type, props, displayStyle }),
		close: useModalStore.getState().close,
		back: useModalStore.getState().goBack,
		setWorkingData: useModalStore.getState().setWorkingData,
		getWorkingData: useModalStore.getState().getWorkingData,
	};
}

// completely tested + working
export function useCart() {
	useZorgoBoot();

	// zustand actions are stable references; getState avoids selector churn
	const store = CartStore.getState();

	const workingOrder: Order = CartStore((state) => state.workingOrder);
	const tip = CartStore((state) => state.selectedTip);

	// discount applies before tax and service fee
	const { subtotal, discount, tax, serviceFee, total } = useCartTotals();

	const itemCount = useMemo(
		() => workingOrder.items.reduce((sum, item) => sum + item.quantity, 0),
		[workingOrder.items],
	);

	return {
		items: workingOrder.items,
		itemCount,
		isEmpty: itemCount === 0,
		customer: workingOrder.customer,
		promoCode: workingOrder.promo_code,
		tip,
		subtotal,
		discount,
		tax,
		serviceFee,
		total,

		addItem: store.addItem,
		removeItem: store.removeItem,
		updateItem: store.updateItem,
		resetCart: () => {
			store.resetOrder();
			store.setOrderType(2); // website orders default back to type 2
		},
		setCustomer: store.setCustomer,
		setLocationId: store.setLocationId,
		setOrderType: store.setOrderType,
		setTimeRequested: store.setTimeRequested,
		setTip: store.setTip,
		getItemTotal: (item: OrderItem) => calculateItemPrice(item),
		getOrder: () => CartStore.getState().workingOrder,
		resolveShortUrl: (slug: string) =>
			store.setCartFromURL(slug, WebsiteCoreStore.getState().token),
	};
}

// location setting and stuff
// completely tested + working
export function useLocation(options?: { promptLocationSelection?: boolean }) {
	useZorgoBoot();

	const locations: Location[] = LocationStore((state) => state.locations);
	const franchises = LocationStore((state) => state.franchises);
	const currentLocation: Location | null = LocationStore(
		(state) => state.selectedLocation,
	);
	const setLocation: (location: Location) => void = LocationStore(
		(state) => state.setSelectedLocation,
	);
	const getIsCurrentLocationOpen = LocationStore(
		(state) => state.getIsCurrentLocationOpen,
	);

	// only expose locations whose franchise has actually loaded
	const availableLocations = useMemo(
		() =>
			locations.filter((l) =>
				franchises.some((f) => f.franchise_id === l.franchise_id),
			),
		[locations, franchises],
	);

	// no location is auto-selected on the website (see LocationStore.initialize's
	// token branch), so pages that can't work without one — e.g. payment — pass
	// promptLocationSelection to detect the "loaded but nothing chosen" state and
	// force the user to pick, instead of silently stalling on "Setting up payment...".
	const needsLocationSelection =
		!!options?.promptLocationSelection &&
		!currentLocation &&
		availableLocations.length > 0;

	return {
		availableLocations,
		currentLocation,
		setLocation,
		getIsCurrentLocationOpen,
		needsLocationSelection,
	};
}



/**
 * Reactive menu data for the configured franchise.
 *
 * `items` excludes catering categories; use `allItems`,
 * `cateringPrimaryItem`, or `cateringAddOns` when building catering flows.
 *
 * @example
 * const { items, categories } = useMenu();
 */

// completely tested + working
export function useMenu() {
	useZorgoBoot();

	const allItems = MenuStore((state) => state.items);
	const categories: Category[] = MenuStore((state) => state.categories);

	const items = useMemo(
		() =>
			allItems.filter((item) => {
				const category = categories.find(
					(c) => c.category_id === item.category_id,
				);
				return !category?.is_catering;
			}),
		[allItems, categories],
	);


	return {
		items,
		allItems,
		categories,
	};
}

/**
 * Seeds a store with prebuilt data (see the app's prebuild script) during the
 * first render, so the first client paint already shows content instead of empty
 * state. Boot then refreshes the store from Supabase.
 *
 * Only seeds when the store is still empty (`isEmpty`), so client-side navigation
 * never clobbers freshly fetched data with the stale build-time snapshot.
 *
 * Note: this only helps the client's first paint — zustand serves
 * getInitialState() during SSR, so the seed never reaches server HTML. Pages that
 * need SSR content must read the prebuilt data directly (see app/menu/page.tsx).
 *
 * @example
 * useHydrateStore(MenuStore, menu, (s) => s.hydrate, (s) => !s.items?.length);
 */
export function useHydrateStore<S, D>(
	store: { getState: () => S },
	seed: D,
	getHydrate: (state: S) => (data: D) => void,
	isEmpty: (state: S) => boolean,
) {
	const state = store.getState();
	if (isEmpty(state)) getHydrate(state)(seed);
}

/** MenuStore-specific wrapper. `items` may be nullish before persist rehydrates. */
export function useHydrateMenu(menu: Menu) {
	useHydrateStore(MenuStore, menu, (s) => s.hydrate, (s) => !s.items?.length);
}

// flattens component and item selections into a single list 
// see todo list
function ruleOptionDefs(rule: Rule) {
	return [
		...(rule.components ?? []).map((c: RuleComponent) => ({
			key: `component:${c.component_id}`,
			id: c.component_id,
			type: "component" as const,
			name: c.name,
			basePrice: c.upcharge_price || 0,
			description: c.description,
		})),
		...(rule.items ?? []).map((i: RuleItem) => ({
			key: `item:${i.item_id}`,
			id: i.item_id,
			type: "item" as const,
			name: i.name,
			basePrice: i.upcharge_price || 0,
			description: i.description,
		})),
	];
}



/**
 * Drives the item customization flow for a single menu item: variant choice,
 * rule selections, component servings, quantity, and comments. Produces a
 * live `draft` OrderItem and a `submit` that adds or updates the cart.
 *
 * @param baseItemId - `base_item_id` of the menu item being customized.
 * @param seed - Existing OrderItem to pre-fill from, e.g. when editing a cart line.
 * @param editIndex - Cart index to update on submit; omit to add a new item instead.
 *
 * @returns `item`/`variant`/`variants` for the item being built, `setVariant`
 * to switch variants, `ruleGroups` for rendering rule UI (each option carries
 * a `toggle`), `unmetRule`/`canSubmit` for validation state, `submit` to
 * commit the draft to the cart, `quantity`/`setQuantity`, `comments`/`setComments`,
 * `setComponentServings`, `price`/`salePrice`, `isEditMode`, and the raw `draft`.
 *
 * @example
 * const { item, ruleGroups, canSubmit, submit } = useItemCustomization(baseItemId);
 */
export function useItemCustomization(
	baseItemId: number,
	seed?: OrderItem,
	editIndex?: number,
) {
	useZorgoBoot();

	// boolean. shows user if they're adding or editting.
	const isEditMode = editIndex != null;

	const { allItems } = useMenu();

	// memoize the item so we dont fetch shit for every single menu item
	const item = useMemo(
		() => allItems.find((i) => i.base_item_id === baseItemId),
		[allItems, baseItemId],
	);

	// which variant?
	const [variantId, setVariantId] = useState<number | null>(
		seed?.item_id ?? null,
	);

	// picked selections
	const [picked, setPicked] = useState<Record<number, string[]>>(() => {
		const initial: Record<number, string[]> = {};
		for (const rs of seed?.selections ?? [])
			initial[rs.rule_id] = rs.selections.map((s) =>
				portionKey(`${s.type}:${s.id}`, s.portion),
			);
		return initial;
	});

	// picked servings for components
	const [servings, setServings] = useState<Record<number, number>>(() => {
		const initial: Record<number, number> = {};
		for (const c of seed?.components ?? []) initial[c.id] = c.quantity_servings;
		return initial;
	});

	// quantity of item itself. never below 1 — a cart line of zero pizzas is not
	// a thing, so every form gets the floor for free instead of re-clamping
	const [quantity, setQuantityRaw] = useState(seed?.quantity ?? 1);
	const setQuantity = useCallback(
		(next: number | ((current: number) => number)) =>
			setQuantityRaw((q) =>
				Math.max(1, typeof next === "function" ? next(q) : next),
			),
		[],
	);

	// comments
	const [comments, setComments] = useState(seed?.comments ?? "");

	// variant from base item
	const variant: ItemVariant =
		item?.variants.find((v) => v.item_id === variantId) ??
		item?.variants[0]!;

	// how the customer has cut the item, and which section the picker is editing.
	// `activeSection` null = editing the whole item. See docs/portions.md §4.
	const scheme = variant?.portion_scheme ?? null;
	const [divisions, setDivisionsState] = useState(
		() => scheme?.min_divisions ?? 1,
	);
	const [activeSection, setActiveSection] = useState<number | null>(null);

	// set variant
	const setVariant = useCallback((next: ItemVariant) => {
		setVariantId(next.item_id);
		setPicked({}); // rules differ per variant
		setServings({});
		// portionability is a property of the size, so the cut resets with it
		setDivisionsState(next.portion_scheme?.min_divisions ?? 1);
		setActiveSection(null);
	}, []);

	/**
	 * Re-cut the item, carrying existing selections over. Returns the selections
	 * that had to be dropped because neither count divides the other (halves →
	 * thirds), so the UI can warn rather than silently losing them.
	 */
	const setDivisions = useCallback((next: number) => {
		const dropped: string[] = [];
		setPicked((prev) => {
			const remapped: Record<number, string[]> = {};
			for (const [ruleId, keys] of Object.entries(prev)) {
				const out = new Set<string>();
				for (const key of keys) {
					const { baseKey, portion } = parsePortionKey(key);
					if (!portion) {
						out.add(baseKey); // whole-item selections survive any cut
						continue;
					}
					const mapped = remapPortion(portion, next);
					if (!mapped) {
						dropped.push(baseKey);
						continue;
					}
					for (const p of mapped) out.add(portionKey(baseKey, p));
				}
				remapped[Number(ruleId)] = collapseWholeKeys([...out], next);
			}
			return remapped;
		});
		setDivisionsState(next);
		// an uncut item has no sections to edit — 1/1 is the whole item
		setActiveSection((s) => (s != null && (next === 1 || s > next) ? null : s));
		return dropped;
	}, []);

	// rules for the variant + base item (variant rules win when both exist)
	const ruleDefs: Rule[] = useMemo(
		() => (variant?.rules ?? item?.rules ?? []).filter((r) => r.rule_id != null),
		[variant, item],
	);

	const handleRuleOptionPick = useCallback(
		(ruleId: number, key: string, max: number) => {
			setPicked((prev) => {
				const current = prev[ruleId] ?? [];
				if (current.includes(key))
					return { ...prev, [ruleId]: current.filter((k) => k !== key) };

				// selecting a section of something already whole-item is a no-op;
				// selecting one while the other sections exist collapses to whole
				const { baseKey, portion } = parsePortionKey(key);
				if (portion && current.includes(baseKey)) return prev;

				if (max === 1) return { ...prev, [ruleId]: [key] }; // single-select swaps rather than blocks

				// the cap counts weighted units, so two halves fill one slot
				const weight = current.reduce(
					(sum, k) => sum + portionWeight(parsePortionKey(k).portion),
					0,
				);
				if (weight + portionWeight(portion) > max) return prev;

				return {
					...prev,
					[ruleId]: collapseWholeKeys([...current, key], divisions),
				};
			});
		},
		[divisions],
	);

	/**
	 * Move an option onto one section, or onto the whole item with a null
	 * portion, replacing wherever it currently sits. This is the per-option
	 * placement model — a form whose options each carry their own left/right control
	 * drives this, where `toggle` follows the shared `activeSection` instead.
	 * Placement never blocks on `max`: the option is already selected, and
	 * narrowing it to a section only ever lowers the weighted count.
	 */
	const placeOption = useCallback(
		(ruleId: number, baseKey: string, portion: string | null) => {
			setPicked((prev) => ({
				...prev,
				[ruleId]: [
					...(prev[ruleId] ?? []).filter(
						(k) => parsePortionKey(k).baseKey !== baseKey,
					),
					portionKey(baseKey, portion),
				],
			}));
			// the cut has to be at least as fine as the section just used, or the
			// item is claiming a half it isn't cut into
			if (portion)
				setDivisionsState((d) => Math.max(d, parsePortion(portion).divisions));
		},
		[],
	);

	/** Drop an option from a rule, whichever sections it was covering. */
	const clearOption = useCallback((ruleId: number, baseKey: string) => {
		setPicked((prev) => ({
			...prev,
			[ruleId]: (prev[ruleId] ?? []).filter(
				(k) => parsePortionKey(k).baseKey !== baseKey,
			),
		}));
	}, []);


	// ui renderable rule groups (spreads rule objects + convenience functions)
	const ruleGroups: CustomizationRule[] = useMemo(
		() =>
			ruleDefs.map((rule) => {
				const ruleId = rule.rule_id!;
				const current = picked[ruleId] ?? [];
				const max = rule.max_selection ?? Infinity;
				const included = rule.included_quantity ?? 0;

				// a rule only splits if it says so — you can't have thin crust on
				// one half — so non-portionable rules ignore activeSection entirely
				const portionable = !!scheme && !!rule.is_portionable;
				const section = portionable ? activeSection : null;
				const portion = section != null ? `${section}/${divisions}` : null;

				// counts are weighted: two halves of pepperoni is one topping, not two
				const selectedCount = current.reduce(
					(sum, k) => sum + portionWeight(parsePortionKey(k).portion),
					0,
				);
				const isFull = selectedCount >= max;

				const defs = ruleOptionDefs(rule);
				const priceOf = (baseKey: string) =>
					defs.find((d) => d.key === baseKey)?.basePrice ?? 0;
				const charged = weightedUpcharges(current, priceOf, included);

				return {
					...rule,
					rule_id: ruleId,
					max,
					selectedCount,
					portionable,
					subtext: getRuleSelectionMessage(rule),
					satisfied: selectedCount >= rule.min_selection && selectedCount <= max,
					message: () => {
						if (selectedCount < rule.min_selection) {
							return `Choose at least ${rule.min_selection} option${rule.min_selection > 1 ? "s" : ""}`;
						}
						if (selectedCount > max) {
							return `Choose no more than ${max} option${max > 1 ? "s" : ""}`;
						}
						return null;
					},

					options: defs.map(
						({ basePrice, ...def }): CustomizationOption => {
							// when a section is active, this option means *that section* of it
							const key = portionKey(def.key, portion);
							const selected = current.includes(key);
							const whole = !!portion && current.includes(def.key);

							// sections this option currently covers, for the picker to shade
							const coveredSections = current.flatMap((k) => {
								const p = parsePortionKey(k);
								return p.baseKey === def.key && p.portion
									? [parsePortion(p.portion).index]
									: [];
							});

							// selected: what it actually costs. unselected: its list
							// price, always — quoting an unpicked option at zero because
							// a free slot is still open hides every price on the menu
							// until something is picked, and then appears to raise them.
							// Only the selection actually holding the slot reads as free.
							const weight = portionWeight(portion);
							const projected = Math.ceil(basePrice * weight);

							// with per-option placement nothing is "active", so an option
							// sitting on a section would otherwise price as a whole one
							const placed = portion
								? null
								: current.find(
										(k) =>
											k !== def.key &&
											parsePortionKey(k).baseKey === def.key,
									);

							return {
								...def,
								key,
								portion,
								coveredSections,
								coveredWhole: current.includes(def.key),
								upcharge:
									charged.get(key) ??
									(placed ? charged.get(placed)! : projected),
								selected: selected || whole,
								disabled: (isFull && !selected && max !== 1) || whole,
								toggle: () => handleRuleOptionPick(ruleId, key, max),
							};
						},
					),
				};
			}),
		[ruleDefs, picked, handleRuleOptionPick, scheme, activeSection, divisions],
	);


	// ui renderable rule selections (spreads rule objects + convenience functions)
	// built from `picked`, not from ruleGroups — ruleGroups only surfaces the
	// section being edited, and every section belongs in the order
	const selections: RuleSelection[] = useMemo(
		() =>
			ruleDefs
				.map((rule) => {
					const ruleId = rule.rule_id!;
					const keys = picked[ruleId] ?? [];
					const defs = ruleOptionDefs(rule);
					const charged = weightedUpcharges(
						keys,
						(baseKey) => defs.find((d) => d.key === baseKey)?.basePrice ?? 0,
						rule.included_quantity ?? 0,
					);

					return {
						rule_id: ruleId,
						group_name: rule.group_name,
						selections: keys.flatMap((key) => {
							const { baseKey, portion } = parsePortionKey(key);
							const def = defs.find((d) => d.key === baseKey);
							if (!def) return [];
							return [
								{
									id: def.id,
									type: def.type,
									quantity: 1,
									upcharge: charged.get(key) ?? 0,
									name: def.name,
									...(portion ? { portion } : {}),
								},
							];
						}),
					};
				})
				.filter((rs) => rs.selections.length > 0),
		[ruleDefs, picked],
	);

	// draft of item ONLY kept in hook that gets added to cart upon submission.
	const draft: OrderItem | null = useMemo(() => {
		if (!item || !variant) return null;
		return {
			item_id: variant.item_id,
			base_item_id: item.base_item_id,
			category_id: item.category_id,
			name: variant.name,
			quantity,
			price: variant.price,
			components: (variant.components ?? []).map((c) => ({
				...c,
				quantity_servings: servings[c.id] ?? c.servings_per_item ?? 1,
			})) as OrderComponent[],
			selections,
			comments,
		};
	}, [item, variant, quantity, servings, selections, comments]);

	const unmetRule = ruleGroups.find((r) => !r.satisfied) ?? null;
	const canSubmit = !!draft && !unmetRule;

	const submit = useCallback(() => {
		if (!draft || ruleGroups.some((r) => !r.satisfied)) return null;
		if (isEditMode) CartStore.getState().updateItem(draft, editIndex);
		else CartStore.getState().addItem(draft);
		return draft;
	}, [draft, ruleGroups, isEditMode, editIndex]);

	const price = draft ? calculateItemPrice(draft) : 0;
	const onSale =
		!!variant?.display_price && variant.display_price < variant.price;

	return {
		item, // base item
		variant, // current variant selected
		variants: item?.variants ?? [], // all available variants
		setVariant, // set working var

		ruleGroups, // ui renderable rule groups
		unmetRule, // whats blocking submission?
		canSubmit, // can we submit?
		submit, // adds to cart

		// portions — null scheme means this variant isn't splittable and the
		// picker shouldn't render at all. See docs/portions.md.
		portionScheme: scheme,
		divisions, // how the item is currently cut
		setDivisions, // re-cut, remapping selections; returns any it had to drop
		divisionOptions: scheme ? divisionsFor(scheme) : [],
		activeSection, // section being edited; null = whole item
		setActiveSection,
		placeOption, // put one option on a section (or null = whole item)
		clearOption, // remove one option from a rule entirely

		quantity, // current item quantity
		setQuantity, // set item quantity
		comments,
		setComments,
		setComponentServings: (componentId: number, qty: number) =>
			setServings((prev) => ({ ...prev, [componentId]: Math.max(0, qty) })),

		price,

		// revise sale price
		salePrice:
			onSale && draft
				? calculateItemPrice({ ...draft, display_price: variant!.display_price }, true)
				: undefined,
		isEditMode,
		draft,
	};
}

// completely tested + working
export function usePromotions() {
	useZorgoBoot();

	const currentLocation = LocationStore((state) => state.selectedLocation);
	const activePromotions: Promotion[] = PromotionStore(
		(state) => state.activePromotions,
	);
	const workingOrder: Order = CartStore((state) => state.workingOrder);
	const selectedPromotion: Promotion | undefined = CartStore(
		(state) => state.selectedPromotion,
	);
	const promoCode = workingOrder.promo_code;

	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const appliedUrlPromoRef = useRef<string | null>(null);

	const itemDiscountTotal = useMemo(
		() =>
			workingOrder.items.reduce(
				(sum, item) => sum + (item.discount_amount ?? 0),
				0,
			),
		[workingOrder.items],
	);

	const cartTotal = useMemo(
		() => calculateOrderSubtotal({ order: workingOrder }),
		[workingOrder],
	);

	const discountAmount = useMemo(() => {
		if (!selectedPromotion) return itemDiscountTotal;
		try {
			return calculatePromoDiscount(selectedPromotion, workingOrder, new Date());
		} catch {
			return 0;
		}
	}, [itemDiscountTotal, selectedPromotion, workingOrder]);

	// when no code-gated promo is selected, surface the item-level promo doing the most work
	const itemPromotion = useMemo(() => {
		if (selectedPromotion || itemDiscountTotal <= 0) return null;

		const totalsByPromoId = new Map<number, number>();
		for (const item of workingOrder.items) {
			if (!item.applied_promo_id || !item.discount_amount) continue;
			totalsByPromoId.set(
				item.applied_promo_id,
				(totalsByPromoId.get(item.applied_promo_id) ?? 0) +
				item.discount_amount,
			);
		}

		const topPromoId = Array.from(totalsByPromoId.entries()).sort(
			(a, b) => b[1] - a[1],
		)[0]?.[0];

		return activePromotions.find((promo) => promo.id === topPromoId) ?? null;
	}, [activePromotions, itemDiscountTotal, selectedPromotion, workingOrder.items]);

	const appliedPromo = selectedPromotion ?? itemPromotion;

	// fetch active promotions when location changes
	useEffect(() => {
		if (!currentLocation?.franchise_id) return;
		let cancelled = false;
		setLoading(true);
		PromotionStore.getState()
			.getActivePromotions(
				currentLocation.franchise_id,
				currentLocation.location_id,
			)
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [currentLocation?.franchise_id, currentLocation?.location_id]);

	// keep code-gated validation messaging aligned with the cart's selected promo
	useEffect(() => {
		if (!promoCode) {
			setError(null);
			return;
		}
		if (selectedPromotion && discountAmount > 0) {
			setError(null);
			return;
		}

		if (
			selectedPromotion?.min_purchase_amount &&
			cartTotal < selectedPromotion.min_purchase_amount
		) {
			setError(
				`Minimum purchase of $${(selectedPromotion.min_purchase_amount / 100).toFixed(2)} required`,
			);
			return;
		}

		if (selectedPromotion) {
			setError("Promotion not applicable");
		}
	}, [cartTotal, discountAmount, promoCode, selectedPromotion]);

	const applyPromo = useCallback(
		async (code: string) => {
			const trimmedCode = code.trim();
			if (!trimmedCode) return;
			if (!currentLocation?.franchise_id || !currentLocation?.location_id) {
				setError("Please select a location first");
				return;
			}

			setLoading(true);
			setError(null);

			try {
				const promo = await PromotionStore.getState().getPromotionByCode(
					trimmedCode,
					currentLocation.franchise_id,
				);

				if (!promo) {
					CartStore.getState().removeOrderPromotion();
					setError("Invalid promotion code");
					return;
				}

				CartStore.getState().applyOrderPromotion(promo);
			} catch {
				setError("Unable to apply promotion");
			} finally {
				setLoading(false);
			}
		},
		[currentLocation?.franchise_id, currentLocation?.location_id],
	);

	// re-evaluate item-level promos whenever the promotion list refreshes;
	// covers items already in cart when promotions first load
	useEffect(() => {
		if (!CartStore.getState().workingOrder.promo_code) {
			CartStore.getState().checkBestPromo();
		}
	}, [activePromotions]);

	// sync URL ?promo= with cart
	useEffect(() => {
		if (typeof window === "undefined") return;
		const params = new URLSearchParams(window.location.search);
		const code = params.get("promo");
		if (!code || code === promoCode || appliedUrlPromoRef.current === code)
			return;
		appliedUrlPromoRef.current = code;
		void applyPromo(code);
	}, [applyPromo, promoCode, currentLocation?.location_id]);

	const removePromo = useCallback(() => {
		setError(null);
		appliedUrlPromoRef.current = null;
		CartStore.getState().overrideOrderPromotion(null);
		if (typeof window !== "undefined") {
			const url = new URL(window.location.href);
			if (url.searchParams.has("promo")) {
				url.searchParams.delete("promo");
				window.history.replaceState({}, "", url.toString());
			}
		}
	}, []);

	return {
		promoCode: promoCode ?? "",
		setPromoCode: (code: string) => {
			if (code) void applyPromo(code);
			else removePromo();
		},
		appliedPromo,
		discountAmount,
		error,
		loading,
		applyPromo,
		removePromo,
		activePromotions,
	};
}

// completely tested + working
export function usePayment() {
	useZorgoBoot();

	const clientSecret = PaymentStore((s) => s.clientSecret);
	const intentType = PaymentStore((s) => s.intentType);
	const isLoading = PaymentStore((s) => s.isLoading);
	const error = PaymentStore((s) => s.error);
	const stripe = PaymentStore((s) => s.stripe);
	const finalAmount = PaymentStore((s) => s.finalAmount);
	const workingOrder = CartStore((s) => s.workingOrder);

	const elementOptions: StripeElementsOptions | null = clientSecret
		? ({
			clientSecret,
			defaultValues: {
				billingDetails: {
					name:
						(workingOrder.customer.first_name ?? "") +
						" " +
						(workingOrder.customer.last_name ?? ""),
					email: workingOrder.customer.email,
					phone: workingOrder.customer.phone,
				},
			},
		} as StripeElementsOptions)
		: null;
	const submitPayment: (
		stripe: unknown,
		elements: unknown,
		clientSecret: string,
		returnUrl: string,
		customer: Customer,
	) => Promise<{
		success: boolean;
		error?: string;
		paymentIntentId?: string;
	}> = PaymentStore.getState().confirmPayment;

	return {
		clientSecret,
		intentType,
		stripe,
		elementOptions,
		total: finalAmount,
		isLoading,
		error,
		isReady: !!(clientSecret && stripe),
		startCheckout: PaymentStore.getState().beginCheckout,
		// clears the intent/order so the user can go back and edit the cart;
		// the next startCheckout creates a fresh order reflecting any changes
		resetCheckout: PaymentStore.getState().reset,
		submitPayment,
		paymentElementOptions: {
			layout: "accordion" as const,
			fields: {
				billingDetails: {
					name: "never" as const,
					email: "never" as const,
					phone: "never" as const,
					address: "auto" as const,
				},
			},
		},
		getReturnStatus: PaymentStore.getState().getReturnStatus,
		getReturnUrl: WebsiteCoreStore.getState().getSiteUrl,
	};
}


// see todo list
export function useCateringConfig() {
	useZorgoBoot();

	const catering = MenuStore((state) => state.franchiseCateringConfig);
	const delivery = MenuStore((state) => state.franchiseDeliveryConfig);

	return {
		minimum_notice_hours: catering.minimum_notice_hours,
		minimum_people_required: catering.minimum_people_required,
		minimum_price: catering.minimum_price,
		does_cater: catering.does_cater,

		does_deliver: delivery.does_deliver,
		delivery_fee_cents: delivery.delivery_fee_cents,
		max_delivery_radius_miles: delivery.max_delivery_radius_miles,
		cents_per_mile: delivery.cents_per_mile,
	};
}


// recommendations, fetch on demand
export function useRecommendations() {
	useZorgoBoot();

	const recommendations: RecommendationResult[] = RecommendationStore(
		(s) => s.recommendations,
	);
	const isLoading = RecommendationStore((s) => s.isLoading);
	const error = RecommendationStore((s) => s.error);
	const strategy = RecommendationStore((s) => s.strategy);
	const lastFetchedAt = RecommendationStore((s) => s.lastFetchedAt);

	return {
		recommendations,
		isLoading,
		error,
		strategy,
		lastFetchedAt,
		refresh: (request: RecommendationRequest) =>
			RecommendationStore.getState().fetchRecommendations(request),
		setStrategy: (s: RecommendationStrategy) =>
			RecommendationStore.getState().setStrategy(s),
		clear: () => RecommendationStore.getState().clear(),
	};
}




let trackingOwner: symbol | null = null;

// Lazily-created logging-v2 logger for restaurant sites. Context lives in a
// module-level object so getContext always sees the latest session identifiers.
let siteLog: ReturnType<typeof createLog> | null = null;
let siteLogCtx: Partial<EventRow> = {};
function getSiteLog() {
	if (!siteLog)
		siteLog = createLog({
			source: "restaurant_site",
			getContext: () => siteLogCtx,
		});
	return siteLog;
}

/**
 * Session lifecycle, page views with duration, UTM/referrer capture, and
 * queue management. Safe to mount multiple times — only the first mounted
 * instance tracks. All tracking is gated on cookie consent.
 */

// private heavy function. usage embedded in useCustomer
function useTracking() {
	useZorgoBoot();

	const consentGiven = WebsiteCoreStore((s) => s.consentGiven);
	const anonymousId = WebsiteCoreStore((s) => s.anonymousId);
	const config = WebsiteCoreStore((s) => s.config);
	const locationStoreFranchiseId = LocationStore((s) => s.franchiseId);
	const pathname = usePathnameImpl();

	const idRef = useRef<symbol | null>(null);
	if (!idRef.current) idRef.current = Symbol("zorgo-tracking");
	const [isOwner, setIsOwner] = useState(false);

	const prevPathRef = useRef<string | null>(null);
	const pageEnteredAtRef = useRef<number>(Date.now());
	const sessionStartRef = useRef<number>(Date.now());
	const pagesVisitedRef = useRef(0);
	const sessionTrackedRef = useRef(false);
	const sessionEndedRef = useRef(false);
	const utmRef = useRef(
		typeof window === "undefined"
			? undefined
			: parseUtmParams(window.location.search),
	);


	// set owner to self
	useEffect(() => {
		if (trackingOwner === null) {
			trackingOwner = idRef.current;
			setIsOwner(true);
		}
		return () => {
			if (trackingOwner === idRef.current) {
				trackingOwner = null;
			}
		};
	}, []);

	useEffect(() => {

		// return on no consent or no owner
		if (!isOwner) return;
		if (!consentGiven) {
			sessionTrackedRef.current = false;
			return;
		}

		const sessionId = getOrCreateSessionId();

		// get referral source from url params
		const referrer =
			typeof document !== "undefined"
				? document.referrer || undefined
				: undefined;

		// determine if this is necessary
		const franchiseId = config.franchiseId ?? locationStoreFranchiseId;

		siteLogCtx = {
			session_id: sessionId,
			anonymous_id: anonymousId || null,
			franchise_id: franchiseId != null ? Number(franchiseId) : null,
			location_id: config.locationId != null ? Number(config.locationId) : null,
		};
		const log = getSiteLog();

		if (!sessionTrackedRef.current) {
			sessionTrackedRef.current = true;
			sessionEndedRef.current = false;
			log.info(website.session_started, {
				landing_page: pathname,
				referrer,
				utm: utmRef.current,
			});
			pagesVisitedRef.current = 1;
			sessionStartRef.current = Date.now();
		}

		const handleEnd = () => {
			if (sessionEndedRef.current) return;
			sessionEndedRef.current = true;

			if (prevPathRef.current) {
				log.info(website.page_exited, {
					path: prevPathRef.current,
					duration_ms: Date.now() - pageEnteredAtRef.current,
				});
			}

			// ponytail: events POST immediately (no queue), so the unload path has no
			// keepalive flush; the final events can be lost on hard close. Add a
			// keepalive sink to createLog if that loss ever matters.
			log.info(website.session_ended, {
				duration_ms: Date.now() - sessionStartRef.current,
				pages_visited: pagesVisitedRef.current,
			});
		};

		const onVisibilityChange = () => {
			if (document.visibilityState === "hidden") handleEnd();
		};

		window.addEventListener("beforeunload", handleEnd);
		document.addEventListener("visibilitychange", onVisibilityChange);

		return () => {
			window.removeEventListener("beforeunload", handleEnd);
			document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	}, [isOwner, consentGiven, anonymousId, locationStoreFranchiseId]);

	// track page navigations
	useEffect(() => {
		if (!isOwner || !consentGiven || !sessionTrackedRef.current) return;

		if (prevPathRef.current && prevPathRef.current !== pathname) {
			getSiteLog().info(website.page_exited, {
				path: prevPathRef.current,
				duration_ms: Date.now() - pageEnteredAtRef.current,
			});
		}

		if (prevPathRef.current !== pathname) {
			const isFirst = prevPathRef.current === null;
			getSiteLog().info(website.page_viewed, {
				path: pathname,
				referrer:
					typeof document !== "undefined"
						? document.referrer || undefined
						: undefined,
				utm: isFirst ? utmRef.current : undefined,
			});
			if (!isFirst) {
				pagesVisitedRef.current += 1;
			}
		}

		prevPathRef.current = pathname;
		pageEnteredAtRef.current = Date.now();
	}, [pathname, consentGiven, isOwner]);
}


// see todo list
export function useCustomer() {
	useZorgoBoot();
	useTracking();

	const customer: Customer = CartStore((s) => s.workingOrder.customer);
	const setCustomer: (customer: Customer) => void =
		CartStore.getState().setCustomer;
	const consentGiven = WebsiteCoreStore((s) => s.consentGiven);
	const consentAnswered = WebsiteCoreStore((s) => s.consentAnswered);
	const anonymousId = WebsiteCoreStore((s) => s.anonymousId);

	return {
		customer,
		consentGiven,
		setCustomer,
		consentAnswered,
		setConsent: WebsiteCoreStore.getState().setConsent,
		anonymousId,
	};
}




