"use client";
import { useState, useEffect, useCallback } from "react";
import { promotionService } from "../services/promotionService";
import { useCart } from "./useCart";
import { useLocation } from "./useLocation";
import type { Promotion } from "@zorgo/universal/interfaces";
import { calculatePromoDiscount } from "@zorgo/universal/utils/priceUtils";

export function usePromotions() {
    const { total: cartTotal, promoCode: storedPromoCode, setPromoCode: setStoredPromoCode } = useCart();
    const { selectedLocation } = useLocation();

    const [promoCode, setPromoCode] = useState<string>(storedPromoCode || "");
    const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
    const [discountAmount, setDiscountAmount] = useState<number>(0);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    // Store fetched promotions
    const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);
    const [manualPromotion, setManualPromotion] = useState<Promotion | null>(null);

    // Sync local state with stored promo code on mount/update
    useEffect(() => {
        if (storedPromoCode !== undefined && storedPromoCode !== promoCode) {
            setPromoCode(storedPromoCode);
        }
    }, [storedPromoCode]);

    // 1. Fetch Automatic Promotions (Location changed)
    useEffect(() => {
        if (!selectedLocation?.location_id || !selectedLocation?.franchise_id) {
            console.log("usePromotions: No location selected, clearing active promotions");
            setActivePromotions([]);
            return;
        }

        console.log("usePromotions: Fetching active promotions for", selectedLocation.franchise_id, selectedLocation.location_id);
        let mounted = true;
        setLoading(true);

        promotionService.getActivePromotions(selectedLocation.franchise_id, selectedLocation.location_id)
            .then(promos => {
                console.log("usePromotions: Fetched promos:", promos);
                if (mounted) setActivePromotions(promos);
            })
            .catch(err => {
                console.error("Error fetching promotions:", err);
                if (mounted) setActivePromotions([]);
            })
            .finally(() => {
                if (mounted) setLoading(false);
            });

        return () => { mounted = false; };
    }, [selectedLocation?.location_id, selectedLocation?.franchise_id]);

    // 2. Fetch Manual Promotion (Code changed)
    useEffect(() => {
        if (!selectedLocation?.franchise_id || !storedPromoCode) {
            setManualPromotion(null);
            return;
        }

        console.log("usePromotions: Fetching manual promotion for code:", storedPromoCode);
        let mounted = true;
        // Don't set global loading here to avoid flickering UI for automatic promos

        promotionService.getPromotionByCode(storedPromoCode, selectedLocation.franchise_id)
            .then(promo => {
                console.log("usePromotions: Fetched manual promo:", promo);
                if (mounted) setManualPromotion(promo);
            })
            .catch(err => {
                console.error("Error fetching manual promotion:", err);
                if (mounted) setManualPromotion(null);
            });

        return () => { mounted = false; };
    }, [storedPromoCode, selectedLocation?.franchise_id]);

    // 3. Evaluate Best Promotion (Cart/Promos changed)
    useEffect(() => {
        // Collect all candidates
        const candidates: Promotion[] = [...activePromotions];
        if (manualPromotion) {
            // Avoid duplicates
            if (!candidates.find(p => p.id === manualPromotion.id)) {
                candidates.push(manualPromotion);
            }
        }

        console.log("usePromotions: Evaluating candidates:", candidates);

        if (candidates.length === 0) {
            setAppliedPromo(null);
            setDiscountAmount(0);
            if (storedPromoCode && !manualPromotion) {
                setError("Invalid promotion code");
            } else {
                setError(null);
            }
            return;
        }

        let bestPromo: Promotion | null = null;
        let bestDiscount = 0;

        for (const promo of candidates) {
            const discount = calculatePromoDiscount(
                promo,
                cartTotal,
                selectedLocation?.location_id
            );

            console.log(`usePromotions: Evaluated promo ${promo.name} (ID: ${promo.id}): discount=${discount}, cartTotal=${cartTotal}`);

            if (discount > bestDiscount) {
                bestDiscount = discount;
                bestPromo = promo;
            }
        }

        if (bestPromo && bestDiscount > 0) {
            setAppliedPromo(bestPromo);
            setDiscountAmount(bestDiscount);
            setError(null);
        } else {
            setAppliedPromo(null);
            setDiscountAmount(0);

            // Error handling for manual code
            if (storedPromoCode) {
                if (!manualPromotion) {
                    setError("Invalid promotion code");
                } else if (manualPromotion.min_purchase_amount && cartTotal < manualPromotion.min_purchase_amount) {
                    const minDollars = manualPromotion.min_purchase_amount / 100;
                    setError(`Minimum purchase of $${minDollars.toFixed(2)} required`);
                } else {
                    // Code valid, but discount is 0 (maybe schedule, or beaten by 0?)
                    // If bestDiscount is 0, it means NO promo applied.
                    setError("Promotion not applicable");
                }
            } else {
                setError(null);
            }
        }

    }, [activePromotions, manualPromotion, cartTotal, storedPromoCode, selectedLocation?.location_id]);

    // Handle URL params
    useEffect(() => {
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const code = params.get("promo");
            if (code && code !== storedPromoCode) {
                setPromoCode(code);
                setStoredPromoCode(code);
            }
        }
    }, [selectedLocation?.location_id]);

    const applyPromo = useCallback(async (code: string) => {
        if (!code) return;

        if (!selectedLocation?.location_id) {
            setError("Please select a location first");
            return;
        }

        setStoredPromoCode(code);
        setPromoCode(code);
    }, [selectedLocation?.location_id, setStoredPromoCode]);

    const removePromo = useCallback(() => {
        setAppliedPromo(null);
        setDiscountAmount(0);
        setPromoCode("");
        setStoredPromoCode(undefined);
        setManualPromotion(null);
        setError(null);

        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            if (url.searchParams.has("promo")) {
                url.searchParams.delete("promo");
                window.history.replaceState({}, "", url.toString());
            }
        }
    }, [setStoredPromoCode]);

    return {
        promoCode,
        setPromoCode,
        appliedPromo,
        discountAmount,
        error,
        loading,
        applyPromo,
        removePromo,
        activePromotions
    };
}