"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { StripeElementsOptions } from "@stripe/stripe-js";
import {
	CartStore,
	LocationStore,
	LogStore,
	MenuStore,
	PaymentStore,
	PromotionStore,
	RecommendationStore,
	WebsiteCoreStore,
} from "@zorgo/universal/store";
import {
	calculateItemPrice,
	calculateOrderSubtotal,
	calculateOrderTotal,
	calculatePromoDiscount,
} from "@zorgo/universal/utils/priceUtils";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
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
} from "../../zorgo/universal/interfaces";
import { ensureZorgoStarted } from "./internal/boot";

// every public hook calls this so the first one mounted anywhere boots the SDK
function useZorgoBoot() {
	useEffect(() => {
		ensureZorgoStarted().catch(console.error);
	}, []);
}

/**
 * Reactive cart state and actions for the current order.
 *
 * @example
 * const { items, total, addItem, removeItem } = useCart();
 */
export function useCart() {
	useZorgoBoot();

	const workingOrder: Order = CartStore((state) => state.workingOrder);
	const tip = CartStore((state) => state.selectedTip);

	const total = useMemo(() => calculateOrderTotal(workingOrder), [workingOrder]);
	const itemCount = useMemo(
		() => workingOrder.items.reduce((sum, item) => sum + item.quantity, 0),
		[workingOrder.items],
	);

	// zustand actions are stable references; getState avoids selector churn
	const store = CartStore.getState();
	const addItem: (
		item: OrderItem,
		promoOverride?: Promotion | null,
	) => void = store.addItem;
	const updateItem: (
		item: OrderItem,
		index: number,
		promoOverride?: Promotion | null,
	) => void = store.updateItem;
	const setCustomer: (customer: Customer) => void = store.setCustomer;

	return {
		items: workingOrder.items,
		customer: workingOrder.customer,
		promoCode: workingOrder.promo_code,
		tip,
		total,
		itemCount,
		isEmpty: workingOrder.items.length === 0,

		addItem,
		removeItem: store.removeItem,
		updateItem,
		resetCart: () => {
			store.resetOrder();
			store.setOrderType(2); // website orders default back to type 2
		},
		setCustomer,
		setLocationId: store.setLocationId,
		setOrderType: store.setOrderType,
		setTimeRequested: store.setTimeRequested,
		setTip: store.setTip,
		applyCateringPreflight: store.applyCateringPreflight,
		getItemTotal: (item: OrderItem) => calculateItemPrice(item),
		getOrder: () => CartStore.getState().workingOrder,
		resolveShortUrl: (slug: string) =>
			store.setCartFromURL(slug, WebsiteCoreStore.getState().token),
	};
}

// location setting and stuff
export function useLocation() {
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

	return {
		availableLocations,
		currentLocation,
		setLocation,
		getIsCurrentLocationOpen,
	};
}

function getDefaultVariant(item: MenuItem): ItemVariant | null {
	return item.variants?.[0] ?? null;
}

/**
 * Reactive menu data for the configured franchise.
 *
 * `items` excludes catering categories; use `allItems`,
 * `cateringPrimaryItem`, or `cateringAddOns` when building catering flows.
 *
 * @example
 * const { items, categories, getItemImageUrl } = useMenu();
 */
export function useMenu() {
	useZorgoBoot();

	const allItems = MenuStore((state) => state.items);
	const categories: Category[] = MenuStore((state) => state.categories);
	const getItemImageUrl = MenuStore((state) => state.getItemImageUrl);

	const items = useMemo(
		() =>
			allItems.filter((item) => {
				const category = categories.find(
					(c) => c.category_id === item.category_id,
				);
				return category?.is_catering === null;
			}),
		[allItems, categories],
	);

	const cateringPrimaryItem = useMemo(() => {
		const item = allItems.find((i) => i.per_person === true) ?? null;
		if (!item) return null;
		return { ...item, price_cents: getDefaultVariant(item)?.price ?? null };
	}, [allItems]);

	const cateringAddOns = useMemo(
		() =>
			allItems
				.filter((item) => {
					const category = categories.find(
						(c) => c.category_id === item.category_id,
					);
					return category?.is_catering === true && item.per_person !== true;
				})
				.map((item) => ({
					...item,
					price_cents: getDefaultVariant(item)?.price ?? null,
				})),
		[allItems, categories],
	);

	return {
		items,
		allItems,
		categories,
		cateringPrimaryItem,
		cateringAddOns,
		getItemImageUrl,
	};
}

// catering + delivery config for the franchise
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

// promotions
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

// stripe only needs loading once per account
let stripeStartedFor: string | undefined;

export function usePayment() {
	useZorgoBoot();

	const currentLocation = LocationStore((s) => s.selectedLocation);
	const clientSecret = PaymentStore((s) => s.clientSecret);
	const intentType = PaymentStore((s) => s.intentType);
	const isLoading = PaymentStore((s) => s.isLoading);
	const error = PaymentStore((s) => s.error);
	const stripe = PaymentStore((s) => s.stripe);
	const finalAmount = PaymentStore((s) => s.finalAmount);
	const workingOrder = CartStore((s) => s.workingOrder);

	useEffect(() => {
		const account = currentLocation?.stripe_account_id;
		if (!account || stripeStartedFor === account) return;
		stripeStartedFor = account;
		PaymentStore.getState().start();
	}, [currentLocation?.stripe_account_id]);

	const elementOptions: StripeElementsOptions | null = clientSecret
		? ({
				clientSecret,
				appearance: { theme: "flat" },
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

// ---------------------------------------------------------------------------
// tracking

function getOrCreateSessionId(): string {
	const make = () => `ses_${crypto.randomUUID()}`;
	if (typeof sessionStorage === "undefined") return make();
	const key = "zorgo_session_id";
	let id = sessionStorage.getItem(key);
	if (!id) {
		id = make();
		sessionStorage.setItem(key, id);
	}
	return id;
}

function parseUtmParams(search: string | null) {
	if (!search) return undefined;
	const params = new URLSearchParams(search);
	const source = params.get("utm_source") || undefined;
	const medium = params.get("utm_medium") || undefined;
	const campaign = params.get("utm_campaign") || undefined;
	if (!source && !medium && !campaign) return undefined;
	return { source, medium, campaign };
}

/**
 * Final queue flush using fetch with keepalive: true so it survives page
 * close. Constructs the Supabase REST URL manually.
 */
function flushWithKeepalive() {
	const { trackingQueue } = LogStore.getState();
	if (trackingQueue.length === 0) return;

	const batch = [...trackingQueue];
	LogStore.setState({ trackingQueue: [] });

	try {
		// unload path stays on raw fetch because we need keepalive: true
		fetch(`${SUPABASE_URL}/rest/v1/interactions`, {
			method: "POST",
			keepalive: true,
			headers: {
				"Content-Type": "application/json",
				apikey: SUPABASE_ANON_KEY,
				Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
			},
			body: JSON.stringify(batch),
		});
	} catch {
		LogStore.setState((state) => ({
			trackingQueue: [...batch, ...state.trackingQueue],
		}));
	}
}

// ponytail: single-owner guard — first mounted useTracking instance drives
// telemetry, extra mounts are no-ops, so useCustomer can embed it safely
let trackingOwner: symbol | null = null;

/**
 * Session lifecycle, page views with duration, UTM/referrer capture, and
 * queue management. Safe to mount multiple times — only the first mounted
 * instance tracks. All tracking is gated on cookie consent.
 */
export function useTracking() {
	useZorgoBoot();

	const consentGiven = WebsiteCoreStore((s) => s.consentGiven);
	const anonymousId = WebsiteCoreStore((s) => s.anonymousId);
	const config = WebsiteCoreStore((s) => s.config);
	const locationStoreFranchiseId = LocationStore((s) => s.franchiseId);
	const pathname = usePathname();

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
		if (!isOwner) return;
		if (!consentGiven) {
			sessionTrackedRef.current = false;
			return;
		}

		const sessionId = getOrCreateSessionId();
		const referrer =
			typeof document !== "undefined"
				? document.referrer || undefined
				: undefined;

		const franchiseId = config.franchiseId ?? locationStoreFranchiseId;
		LogStore.getState().setSignature({
			project_id: Platforms.Website,
			anonymous_id: anonymousId || undefined,
			session_id: sessionId,
			franchise_id: franchiseId ? String(franchiseId) : undefined,
			location_id: config.locationId,
		});

		LogStore.getState().setMetadata({
			user_agent:
				typeof navigator !== "undefined" ? navigator.userAgent : undefined,
			referrer,
		});

		const cleanup = LogStore.getState().initialize();

		if (!sessionTrackedRef.current) {
			sessionTrackedRef.current = true;
			sessionEndedRef.current = false;
			LogStore.getState().track("session_start", {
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
				LogStore.getState().track("page_exit", {
					path: prevPathRef.current,
					duration_ms: Date.now() - pageEnteredAtRef.current,
				});
			}

			LogStore.getState().track("session_end", {
				duration_ms: Date.now() - sessionStartRef.current,
				pages_visited: pagesVisitedRef.current,
			});

			flushWithKeepalive();
		};

		const onVisibilityChange = () => {
			if (document.visibilityState === "hidden") handleEnd();
		};

		window.addEventListener("beforeunload", handleEnd);
		document.addEventListener("visibilitychange", onVisibilityChange);

		return () => {
			window.removeEventListener("beforeunload", handleEnd);
			document.removeEventListener("visibilitychange", onVisibilityChange);
			cleanup();
		};
	}, [isOwner, consentGiven, anonymousId, locationStoreFranchiseId]);

	// track page navigations
	useEffect(() => {
		if (!isOwner || !consentGiven || !sessionTrackedRef.current) return;

		if (prevPathRef.current && prevPathRef.current !== pathname) {
			LogStore.getState().track("page_exit", {
				path: prevPathRef.current,
				duration_ms: Date.now() - pageEnteredAtRef.current,
			});
		}

		if (prevPathRef.current !== pathname) {
			const isFirst = prevPathRef.current === null;
			LogStore.getState().track("page_view", {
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

// customer + consent + tracking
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
		setCustomer,
		consentGiven,
		consentAnswered,
		setConsent: WebsiteCoreStore.getState().setConsent,
		anonymousId,
	};
}

// ---------------------------------------------------------------------------
// item customization

export interface UseItemCustomizationOptions {
	menuItem?: MenuItem | null;
	item?: OrderItem;
	variant?: ItemVariant | null;
	cartIndex?: number;
	/** Override the default cart submit behavior (addItem/updateItem). */
	onSubmit?: (orderItem: OrderItem) => void;
}

export interface UseItemCustomizationReturn {
	variant: ItemVariant | null;
	workingItem: OrderItem | null;
	setWorkingItem: React.Dispatch<React.SetStateAction<OrderItem | null>>;
	handleRuleSelection: (
		ruleId: number,
		component?: RuleComponent,
		ruleItem?: RuleItem,
	) => void;
	handleComponentSelection: (componentIndex: number, quantity: number) => void;
	areAllRulesValid: () => boolean;
	getRuleValidationMessage: (rule: Rule) => string | null;
	handleSubmit: () => OrderItem | null;
	currentPrice: number;
	discountedCurrentPrice?: number;
	isEditMode: boolean;
}

function createBlankOrderItem(
	variant: ItemVariant,
	menuItem: MenuItem,
): OrderItem {
	return {
		item_id: variant.item_id,
		base_item_id: menuItem.base_item_id,
		category_id: menuItem.category_id,
		name: variant.name,
		quantity: 1,
		price: variant.price,
		components: (variant.components || []).map((component) => ({
			...component,
			quantity_servings: component.servings_per_item ?? 1,
		})) as OrderComponent[],
		selections: [],
		comments: "",
	};
}

export function useItemCustomization(
	options?: UseItemCustomizationOptions,
): UseItemCustomizationReturn {
	const variant = options?.variant ?? null;
	const item = options?.item;
	const cartIndex = options?.cartIndex;
	const onSubmitOverride = options?.onSubmit;
	const isEditMode = cartIndex != null;

	const { addItem, updateItem } = useCart();

	const initialConsumed = useRef(false);
	const [workingItem, setWorkingItem] = useState<OrderItem | null>(null);

	useEffect(() => {
		if (!variant) return;
		const menuItem = options?.menuItem;
		if (!menuItem) {
			if (process.env.NODE_ENV !== "production") {
				console.warn(
					"[useItemCustomization] menuItem is required to construct an OrderItem. " +
						"Skipping initialization.",
				);
			}
			return;
		}

		if (!initialConsumed.current && item && item.item_id === variant.item_id) {
			setWorkingItem(item);
			initialConsumed.current = true;
		} else if (
			!initialConsumed.current ||
			workingItem?.item_id !== variant.item_id
		) {
			setWorkingItem(createBlankOrderItem(variant, menuItem));
			initialConsumed.current = true;
		}
	}, [variant, item, options?.menuItem]);

	const handleRuleSelection = (
		ruleId: number,
		component?: RuleComponent,
		ruleItem?: RuleItem,
	) => {
		if (!workingItem || !variant) return;

		const rule = (variant.rules || []).find(
			(candidate) => candidate.rule_id === ruleId,
		);
		if (!rule) return;
		const maxSelection =
			typeof rule.max_selection === "number" &&
			Number.isFinite(rule.max_selection)
				? rule.max_selection
				: Infinity;

		const currentSelections = workingItem.selections ?? [];
		const existingRuleSelection = currentSelections.find(
			(selection) => selection.rule_id === ruleId,
		);

		let selectionEntry: Selection;

		if (component) {
			selectionEntry = {
				id: component.component_id,
				quantity: 1,
				type: "component",
				upcharge: component.upcharge_price || 0,
				name: component.name,
			};
		} else if (ruleItem) {
			selectionEntry = {
				id: ruleItem.item_id,
				quantity: 1,
				type: "item",
				upcharge: ruleItem.upcharge_price,
				name: ruleItem.name,
			};
		} else {
			return;
		}

		const isAlreadySelected = existingRuleSelection?.selections.some(
			(selection) =>
				component
					? selection.id === component.component_id &&
						selection.type === "component"
					: selection.id === ruleItem?.item_id && selection.type === "item",
		);

		if (isAlreadySelected) {
			const updatedSelections = currentSelections
				.map((ruleSelection) =>
					ruleSelection.rule_id === ruleId
						? {
								...ruleSelection,
								selections: ruleSelection.selections.filter((entry) =>
									component
										? !(
												entry.id === component.component_id &&
												entry.type === "component"
											)
										: !(
												entry.id === ruleItem?.item_id && entry.type === "item"
											),
								),
							}
						: ruleSelection,
				)
				.filter((ruleSelection) => ruleSelection.selections.length > 0);

			setWorkingItem({
				...workingItem,
				selections: updatedSelections,
			});
			return;
		}

		const currentCount =
			existingRuleSelection?.selections.reduce(
				(total, entry) => total + entry.quantity,
				0,
			) ?? 0;

		if (currentCount >= maxSelection) {
			if (maxSelection === 1) {
				const replacementSelections = existingRuleSelection
					? currentSelections.map((ruleSelection) =>
							ruleSelection.rule_id === ruleId
								? { ...ruleSelection, selections: [selectionEntry] }
								: ruleSelection,
						)
					: [
							...currentSelections,
							{ rule_id: ruleId, selections: [selectionEntry] },
						];

				setWorkingItem({
					...workingItem,
					selections: replacementSelections as RuleSelection[],
				});
			}
			return;
		}

		const appendedSelections = existingRuleSelection
			? currentSelections.map((ruleSelection) =>
					ruleSelection.rule_id === ruleId
						? {
								...ruleSelection,
								selections: [...ruleSelection.selections, selectionEntry],
							}
						: ruleSelection,
				)
			: [
					...currentSelections,
					{ rule_id: ruleId, selections: [selectionEntry] },
				];

		setWorkingItem({
			...workingItem,
			selections: appendedSelections as RuleSelection[],
		});
	};

	const handleComponentSelection = (
		componentIndex: number,
		quantity: number,
	) => {
		if (
			!workingItem?.components ||
			componentIndex < 0 ||
			componentIndex >= workingItem.components.length
		) {
			return;
		}
		const updatedComponents = workingItem.components.map((component, index) =>
			index === componentIndex
				? { ...component, quantity_servings: Math.max(0, quantity) }
				: component,
		);
		setWorkingItem({ ...workingItem, components: updatedComponents });
	};

	const areAllRulesValid = (): boolean => {
		if (!workingItem || !variant) return false;
		return (variant.rules || []).every((rule) => {
			const ruleSelection = workingItem.selections?.find(
				(s) => s.rule_id === rule.rule_id,
			);
			const totalQuantity =
				ruleSelection?.selections.reduce(
					(acc, selection) => acc + selection.quantity,
					0,
				) || 0;
			return rule.min_selection === 0 || totalQuantity >= rule.min_selection;
		});
	};

	const getRuleValidationMessage = (rule: Rule): string | null => {
		if (!workingItem) return null;
		const ruleSelection = workingItem.selections?.find(
			(s) => s.rule_id === rule.rule_id,
		);
		const totalQuantity =
			ruleSelection?.selections.reduce(
				(acc, selection) => acc + selection.quantity,
				0,
			) || 0;
		const maxSelection =
			typeof rule.max_selection === "number" &&
			Number.isFinite(rule.max_selection)
				? rule.max_selection
				: Infinity;

		if (totalQuantity < rule.min_selection) {
			return `Please select at least ${rule.min_selection} option${rule.min_selection > 1 ? "s" : ""}`;
		}
		if (totalQuantity > maxSelection) {
			return `Please select no more than ${maxSelection} option${maxSelection > 1 ? "s" : ""}`;
		}
		return null;
	};

	const handleSubmit = (): OrderItem | null => {
		if (!workingItem || !areAllRulesValid()) return null;

		if (onSubmitOverride) {
			onSubmitOverride(workingItem);
		} else if (isEditMode) {
			updateItem(workingItem, cartIndex!);
		} else {
			addItem(workingItem);
		}

		return workingItem;
	};

	const currentPrice = useMemo(() => {
		if (!workingItem) return 0;
		return calculateItemPrice(workingItem);
	}, [workingItem]);

	const discountedCurrentPrice = useMemo(() => {
		if (
			!workingItem ||
			!variant?.display_price ||
			variant.display_price >= variant.price
		)
			return undefined;
		const selectionsTotal =
			workingItem.selections?.reduce(
				(ruleSum, ruleSelection) =>
					ruleSum +
					ruleSelection.selections.reduce(
						(selSum, sel) => selSum + sel.upcharge,
						0,
					),
				0,
			) ?? 0;
		return (variant.display_price + selectionsTotal) * workingItem.quantity;
	}, [workingItem, variant]);

	return {
		variant,
		workingItem,
		setWorkingItem,
		handleRuleSelection,
		handleComponentSelection,
		areAllRulesValid,
		getRuleValidationMessage,
		handleSubmit,
		currentPrice,
		discountedCurrentPrice,
		isEditMode,
	};
}
