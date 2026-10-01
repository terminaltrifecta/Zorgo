"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StripeElementsOptions } from "@stripe/stripe-js";
import {
	CartStore,
	CustomerOrderStore,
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
import { ruleOptionDefs, type Menu } from "../utils/menuUtils";
import { distanceInMiles, getRuleSelectionMessage, type Coordinates } from "../utils/orderUtils";
import { isDeliveryAvailable, isDeliveryConfigured } from "../franchiseFeatureConfigs";
import {
	parsePortion,
	parsePortionKey,
	portionKey,
	portionRows,
	remapPortion,
	portionWeight,
	selectionWeight,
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
export function useLocation(options?: {
	promptLocationSelection?: boolean;
	/** Location id to select for the user when nothing is selected yet. */
	autoSelectLocationId?: number;
}) {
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

	// single-location sites have nothing to choose, so they pass
	// autoSelectLocationId and the picker never has to be shown. Only fires while
	// nothing is selected, so it never fights a user's own choice.
	const autoSelectId = options?.autoSelectLocationId;
	useEffect(() => {
		if (autoSelectId == null || currentLocation) return;
		const match = availableLocations.find(
			(l) => l.location_id === autoSelectId,
		);
		if (match) setLocation(match);
	}, [autoSelectId, currentLocation, availableLocations, setLocation]);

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
 * `items` excludes catering categories (Category.is_catering — the sole catering
 * signal per ZOR-396); `allItems` includes them.
 *
 * There is no catering-specific accessor here. A website builds its catering flow
 * from the prebuilt `lib/generated/menu.ts` and `lib/generated/featureConfig.ts`,
 * which is build-time-constant data and doesn't belong behind a reactive hook.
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

	// picked servings for components, keyed like selections: `12` is the whole
	// item, `12@1/2` is one section. 0 servings = removed. See docs/portions.md.
	const [servings, setServings] = useState<Record<string, number>>(() => {
		const initial: Record<string, number> = {};
		for (const c of seed?.components ?? [])
			initial[portionKey(String(c.id), c.portion)] = c.quantity_servings;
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

	// null = this variant isn't splittable and no portion UI should render.
	// Portionability is a property of the size, so it rides on the variant.
	// See docs/portions.md.
	const scheme = variant?.portion_scheme ?? null;

	// set variant
	const setVariant = useCallback((next: ItemVariant) => {
		setVariantId(next.item_id);
		setPicked({}); // rules differ per variant
		setServings({});
	}, []);

	// rules for the variant + base item (variant rules win when both exist)
	const ruleDefs: Rule[] = useMemo(
		() => (variant?.rules ?? item?.rules ?? []).filter((r) => r.rule_id != null),
		[variant, item],
	);

	/**
	 * The one way selections change. An option sits in exactly one place — one
	 * section, or the whole item with a null portion — so this puts it there,
	 * whether it's new, moving, or (tapped where it already is) leaving.
	 *
	 * Moving keeps the option's spot in the list, so it keeps whatever included
	 * slot it held, and skips the `max` check: narrowing something already
	 * selected down to a section only ever lowers the weighted count.
	 */
	const placeOption = useCallback(
		(
			ruleId: number,
			baseKey: string,
			portion: string | null,
			max: number = Infinity,
		) => {
			setPicked((prev) => {
				const current = prev[ruleId] ?? [];
				const key = portionKey(baseKey, portion);
				const at = current.findIndex(
					(k) => parsePortionKey(k).baseKey === baseKey,
				);

				if (at !== -1)
					return {
						...prev,
						[ruleId]:
							current[at] === key
								? current.filter((k) => k !== key) // tapped where it already is
								: current.map((k, i) => (i === at ? key : k)),
					};

				if (max === 1) return { ...prev, [ruleId]: [key] }; // single-select swaps rather than blocks
				// the cap counts weighted units, so two halves fill one slot
				if (selectionWeight(current) + portionWeight(portion) > max)
					return prev;
				return { ...prev, [ruleId]: [...current, key] };
			});
		},
		[],
	);

	/**
	 * Re-cut the item, carrying selections over: `1/2` becomes `1/4, 2/4` going
	 * finer, `3/4` becomes `2/2` going coarser. Selections neither count divides
	 * (halves → thirds) are dropped — see docs/portions.md §4.
	 */
	const recutSelections = useCallback((next: number) => {
		setPicked((prev) => {
			const remapped: Record<number, string[]> = {};
			for (const [ruleId, keys] of Object.entries(prev))
				remapped[Number(ruleId)] = keys.flatMap((key) => {
					const { baseKey, portion } = parsePortionKey(key);
					if (!portion) return [key]; // whole-item selections survive any cut
					// an option covers one section, so a widening remap keeps the
					// first of the sections it becomes
					const mapped = remapPortion(portion, next);
					return mapped ? [portionKey(baseKey, mapped[0]!)] : [];
				});
			return remapped;
		});
	}, []);

	/** Drop an option from a rule, whichever sections it was covering. */
	const clearOption = useCallback((ruleId: number, baseKey: string) => {
		setPicked((prev) => ({
			...prev,
			[ruleId]: (prev[ruleId] ?? []).filter(
				(k) => parsePortionKey(k).baseKey !== baseKey,
			),
		}));
	}, []);


	// keys + option defs + pricing for every rule, resolved once. ruleGroups and
	// selections are two views of this, so neither recomputes the other's work.
	const perRule = useMemo(
		() =>
			ruleDefs.map((rule) => {
				const ruleId = rule.rule_id!;
				const keys = picked[ruleId] ?? [];
				const defs = ruleOptionDefs(rule);
				const byKey = new Map(defs.map((d) => [d.key, d]));
				return {
					rule,
					ruleId,
					keys,
					defs,
					byKey,
					charged: weightedUpcharges(
						keys,
						(baseKey) => byKey.get(baseKey)?.basePrice ?? 0,
						rule.included_quantity ?? 0,
					),
				};
			}),
		[ruleDefs, picked],
	);

	// ui renderable rule groups (spreads rule objects + convenience functions)
	const ruleGroups: CustomizationRule[] = useMemo(
		() =>
			perRule.map(({ rule, ruleId, keys, defs, charged }) => {
				const max = rule.max_selection ?? Infinity;

				// counts are weighted: two halves of pepperoni is one topping, not two
				const selectedCount = selectionWeight(keys);
				const isFull = selectedCount >= max;

				return {
					...rule,
					rule_id: ruleId,
					max,
					selectedCount,
					// a rule only splits if it says so — you can't have thin crust
					// on one half
					portionable: !!scheme && !!rule.is_portionable,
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
							// an option sits in exactly one place: one section, or the
							// whole item. Its live key says which.
							const key = keys.find(
								(k) => parsePortionKey(k).baseKey === def.key,
							);
							const portion = key ? parsePortionKey(key).portion : null;

							return {
								...def,
								key: key ?? def.key,
								portion,
								coveredSections: portion
									? [parsePortion(portion).index]
									: [],
								coveredWhole: !!key && !portion,
								// unselected options quote list price, never 0 just
								// because an included slot is open — otherwise every
								// price hides until something is picked, then appears
								// to rise. Only the option holding the slot reads free.
								upcharge: key ? charged.get(key)! : basePrice,
								selected: !!key,
								disabled: isFull && !key && max !== 1,
								toggle: () => placeOption(ruleId, def.key, null, max),
							};
						},
					),
				};
			}),
		[perRule, scheme, placeOption],
	);


	// what actually goes in the order: every key in `picked`, section and all
	const selections: RuleSelection[] = useMemo(
		() =>
			perRule
				.map(({ rule, ruleId, keys, byKey, charged }) => ({
					rule_id: ruleId,
					group_name: rule.group_name,
					selections: keys.flatMap((key) => {
						const { baseKey, portion } = parsePortionKey(key);
						const def = byKey.get(baseKey);
						return def
							? [
									{
										id: def.id,
										type: def.type,
										quantity: 1,
										upcharge: charged.get(key) ?? 0,
										name: def.name,
										portion,
									},
								]
							: [];
					}),
				}))
				.filter((rs) => rs.selections.length > 0),
		[perRule],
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
			// one row per covered section (docs/portions.md §1), so "no cheese on
			// the left" is a 0-serving row for that section and a normal row for
			// the rest. Untouched components stay one whole-item row.
			components: (variant.components ?? []).flatMap((c) =>
				portionRows(String(c.id), servings, c.servings_per_item ?? 1).map(
					({ portion, value }) => ({ ...c, portion, quantity_servings: value }),
				),
			) as OrderComponent[],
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

		// portions — null scheme means this variant isn't splittable and no
		// portion control should render at all. See docs/portions.md.
		portionScheme: scheme,
		placeOption, // put one option on a section (or null = whole item)
		clearOption, // remove one option from a rule entirely
		recutSelections, // remap selections onto a new division count

		quantity, // current item quantity
		setQuantity, // set item quantity
		comments,
		setComments,
		/**
		 * Set a component's servings for the whole item, or for one section when
		 * `portion` is given. 0 removes it — "no cheese", or "no cheese on the
		 * left half".
		 */
		setComponentServings: (
			componentId: number,
			qty: number,
			portion: string | null = null,
		) =>
			setServings((prev) => {
				const next = { ...prev };
				// a whole-item value overrides whatever the sections said
				if (!portion)
					for (const key of Object.keys(next))
						if (parsePortionKey(key).baseKey === String(componentId))
							delete next[key];
				next[portionKey(String(componentId), portion)] = Math.max(0, qty);
				return next;
			}),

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
export function usePayment(options: { appearance?: StripeElementsOptions["appearance"] } = {}) {
	useZorgoBoot();

	const clientSecret = PaymentStore((s) => s.clientSecret);
	const intentType = PaymentStore((s) => s.intentType);
	const isLoading = PaymentStore((s) => s.isLoading);
	const error = PaymentStore((s) => s.error);
	const stripe = PaymentStore((s) => s.stripe);
	const finalAmount = PaymentStore((s) => s.finalAmount);
	const orderId = PaymentStore((s) => s.orderId);
	const workingOrder = CartStore((s) => s.workingOrder);

	const elementOptions: StripeElementsOptions | null = clientSecret
		? ({
			clientSecret,
			...(options.appearance && { appearance: options.appearance }),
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
		// The order this checkout created. Exposed so the return URL can carry it
		// across the Stripe redirect, which is the only thing that survives one.
		orderId,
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
		mintOrderLinkToken: PaymentStore.getState().mintOrderLinkToken,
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

/**
 * Delivery seam for consumer UIs. Returns a decision, not raw config — callers
 * should never need to read does_deliver/catering_only or know where the radius
 * lives. Pair with CartStore.setDeliveryAddress to record the address.
 */
export function useDelivery(options?: { isCatering?: boolean }) {
	useZorgoBoot();

	const config = MenuStore((state) => state.franchiseDeliveryConfig);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const setDeliveryAddress = CartStore((state) => state.setDeliveryAddress);
	const isCatering = options?.isCatering ?? false;

	const origin = useMemo(
		() =>
			selectedLocation?.lat != null && selectedLocation?.lng != null
				? { lat: selectedLocation.lat, lng: selectedLocation.lng }
				: null,
		[selectedLocation?.lat, selectedLocation?.lng],
	);

	/**
	 * `inRange: null` means undeterminable — the location has no coordinates, or the
	 * franchise has no radius configured. Distinct from `false`, so a UI can say
	 * "couldn't verify" rather than wrongly rejecting a deliverable address.
	 */
	const maxRadiusMiles = config.max_delivery_radius_miles;
	const checkAddress = useCallback(
		(coordinates: Coordinates) => {
			if (!origin) return { inRange: null, miles: null };
			const miles = distanceInMiles(origin, coordinates);
			return {
				inRange: maxRadiusMiles == null ? null : miles <= maxRadiusMiles,
				miles,
			};
		},
		[origin, maxRadiusMiles],
	);

	/** Where address search should look: the location and its delivery radius, or null if either is unknown. */
	const searchBias = useMemo(
		() => (origin && maxRadiusMiles != null ? { ...origin, radiusMiles: maxRadiusMiles } : null),
		[origin, maxRadiusMiles],
	);

	return {
		available: isDeliveryAvailable(config, { isCatering, location: selectedLocation }),
		/** The franchise delivers at all — true even while this location has delivery paused. */
		configured: isDeliveryConfigured(config),
		paused: !!selectedLocation?.delivery_paused,
		feeCents: config.delivery_fee_cents,
		centsPerMile: config.cents_per_mile,
		maxRadiusMiles,
		searchBias,
		/** Null origin (location missing coordinates) is treated as out of range. */
		checkAddress,
		setDeliveryAddress,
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

/** A single customer-facing order, keyed by id — the token-authorized `/catering/order/:id`
 *  read plus the "replace with whatever the last mutation response said" write. Any future
 *  order-mutating call (reorder, cancel, ...) should route its response through `applyOrder`
 *  rather than hand-patching fields onto what's already in the store. */
export function useOrders() {
	useZorgoBoot();

	const orders = CustomerOrderStore((s) => s.orders);
	const isLoading = CustomerOrderStore((s) => s.isLoading);
	const error = CustomerOrderStore((s) => s.error);

	return {
		orders,
		isLoading,
		error,
		getOrder: (orderId: number): Order | undefined => orders[orderId],
		fetchOrder: (orderId: number, token: string) =>
			CustomerOrderStore.getState().fetchOrder(orderId, token),
		applyOrder: (order: Order) => CustomerOrderStore.getState().applyOrder(order),
		clear: () => CustomerOrderStore.getState().clear(),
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




