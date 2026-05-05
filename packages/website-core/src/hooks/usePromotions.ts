"use client";

import { useState, useEffect, useCallback } from "react";
import { PromotionStore } from "@zorgo/universal/store";
import { CartStore } from "@zorgo/universal/store";
import {
	calculateOrderTotal,
	calculatePromoDiscount,
} from "@zorgo/universal/utils/priceUtils";
import { useLocation } from "./useLocation";
import type { Promotion } from "@zorgo/universal/interfaces";

export function usePromotions() {
	const { selectedLocation } = useLocation();
	const activePromotions = PromotionStore((s) => s.activePromotions);
	const promoCode = CartStore((s) => s.workingOrder.promo_code);
	const setPromoCode = CartStore((s) => s.setPromoCode);
	const workingOrder = CartStore((s) => s.workingOrder);
	const cartTotal = CartStore((s) => calculateOrderTotal(s.workingOrder));

	const [manualPromotion, setManualPromotion] = useState<Promotion | null>(null);
	const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
	const [discountAmount, setDiscountAmount] = useState(0);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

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

	// Fetch manual promo when code changes
	useEffect(() => {
		if (!selectedLocation?.franchise_id || !promoCode) {
			setManualPromotion(null);
			return;
		}
		let cancelled = false;
		PromotionStore.getState()
			.getPromotionByCode(promoCode, selectedLocation.franchise_id)
			.then((p) => {
				if (!cancelled) setManualPromotion(p);
			})
			.catch(() => {
				if (!cancelled) setManualPromotion(null);
			});
		return () => {
			cancelled = true;
		};
	}, [promoCode, selectedLocation?.franchise_id]);

	// Evaluate best promotion (client-side preview)
	useEffect(() => {
		const candidates: Promotion[] = [...activePromotions];
		if (manualPromotion && !candidates.find((p) => p.id === manualPromotion.id)) {
			candidates.push(manualPromotion);
		}

		if (candidates.length === 0) {
			setAppliedPromo(null);
			setDiscountAmount(0);
			setError(promoCode ? "Invalid promotion code" : null);
			return;
		}

		let best: Promotion | null = null;
		let bestDiscount = 0;

		for (const promo of candidates) {
			const discount = calculatePromoDiscount(
				promo,
				workingOrder,
				new Date(),
			);
			if (discount > bestDiscount) {
				bestDiscount = discount;
				best = promo;
			}
		}

		if (best && bestDiscount > 0) {
			setAppliedPromo(best);
			setDiscountAmount(bestDiscount);
			setError(null);
			if (!best.is_automatic) {
				CartStore.getState().wipeItemPromos();
			}
		} else {
			setAppliedPromo(null);
			setDiscountAmount(0);
			if (promoCode) {
				if (!manualPromotion) setError("Invalid promotion code");
				else if (
					manualPromotion.min_purchase_amount &&
					cartTotal < manualPromotion.min_purchase_amount
				)
					setError(
						`Minimum purchase of $${(manualPromotion.min_purchase_amount / 100).toFixed(2)} required`
					);
				else setError("Promotion not applicable");
			} else setError(null);
		}
	}, [
		activePromotions,
		manualPromotion,
		cartTotal,
		promoCode,
		selectedLocation?.location_id,
		workingOrder,
	]);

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
		if (code && code !== promoCode) setPromoCode(code);
	}, [selectedLocation?.location_id]);

	const applyPromo = useCallback(
		(code: string) => {
			if (!code) return;
			if (!selectedLocation?.location_id) {
				setError("Please select a location first");
				return;
			}
			setPromoCode(code);
		},
		[selectedLocation?.location_id, setPromoCode]
	);

	const removePromo = useCallback(() => {
		setAppliedPromo(null);
		setDiscountAmount(0);
		setPromoCode(undefined);
		setManualPromotion(null);
		setError(null);
		CartStore.getState().removeOrderPromotion();
		if (typeof window !== "undefined") {
			const url = new URL(window.location.href);
			if (url.searchParams.has("promo")) {
				url.searchParams.delete("promo");
				window.history.replaceState({}, "", url.toString());
			}
		}
	}, [setPromoCode]);
	return {
		promoCode: promoCode ?? "",
		setPromoCode: (code: string) => setPromoCode(code || undefined),
		appliedPromo,
		discountAmount,
		error,
		loading,
		applyPromo,
		removePromo,
		activePromotions,
	};
}
