"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { PromotionStore } from "@zorgo/universal/store";
import { CartStore } from "@zorgo/universal/store";
import {
	calculateOrderSubtotal,
	calculatePromoDiscount,
} from "@zorgo/universal/utils/priceUtils";
import { useLocation } from "./useLocation";

export function usePromotions() {
	const { selectedLocation } = useLocation();
	const activePromotions = PromotionStore((s) => s.activePromotions);
	const promoCode = CartStore((s) => s.workingOrder.promo_code);
	const workingOrder = CartStore((s) => s.workingOrder);
	const selectedPromotion = CartStore((s) => s.selectedPromotion);
	const itemDiscountTotal = CartStore((s) =>
		s.workingOrder.items.reduce(
			(sum, item) => sum + (item.discount_amount ?? 0),
			0,
		),
	);

	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const appliedUrlPromoRef = useRef<string | null>(null);

	const cartTotal = useMemo(() => calculateOrderSubtotal({ order: workingOrder }), [workingOrder]);

	const discountAmount = useMemo(() => {
		if (!selectedPromotion) return itemDiscountTotal;

		try {
			return calculatePromoDiscount(selectedPromotion, workingOrder, new Date());
		} catch {
			return 0;
		}
	}, [itemDiscountTotal, selectedPromotion, workingOrder]);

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

	// Fetch active promotions when location changes
	useEffect(() => {
		if (!selectedLocation?.franchise_id) {
			return;
		}
		let cancelled = false;
		setLoading(true);
		PromotionStore.getState()
			.getActivePromotions(
				selectedLocation.franchise_id,
				selectedLocation.location_id
			)
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [selectedLocation?.franchise_id, selectedLocation?.location_id]);

	// Keep code-gated validation messaging aligned with the cart's selected promo.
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
			if (!selectedLocation?.franchise_id || !selectedLocation?.location_id) {
				setError("Please select a location first");
				return;
			}

			setLoading(true);
			setError(null);

			try {
				const promo = await PromotionStore.getState().getPromotionByCode(
					trimmedCode,
					selectedLocation.franchise_id,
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
		[selectedLocation?.franchise_id, selectedLocation?.location_id],
	);

	// Re-evaluate item-level promos whenever the promotion list refreshes.
	// Covers the case where items are already in cart when promotions first load.
	useEffect(() => {
		if (!CartStore.getState().workingOrder.promo_code) {
			CartStore.getState().checkBestPromo();
		}
	}, [activePromotions]);

	// Sync URL ?promo= with cart
	useEffect(() => {
		if (typeof window === "undefined") return;
		const params = new URLSearchParams(window.location.search);
		const code = params.get("promo");
		if (!code || code === promoCode || appliedUrlPromoRef.current === code) return;
		appliedUrlPromoRef.current = code;
		void applyPromo(code);
	}, [applyPromo, promoCode, selectedLocation?.location_id]);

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
