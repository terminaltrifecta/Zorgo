import { useState, useEffect, useCallback } from "react";
import { promotionService } from "../services/promotionService";
import { useCart } from "./useCart";
import { useLocation } from "./useLocation";
import type { Promotion } from "@zorgo/universal/interfaces";

export function usePromotions() {
  const { total: cartTotal, promoCode: storedPromoCode, setPromoCode: setStoredPromoCode } = useCart();
  const { selectedLocation } = useLocation();
  
  const [promoCode, setPromoCode] = useState<string>(storedPromoCode || "");
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);

  // Sync local state with stored promo code on mount/update
  useEffect(() => {
      if (storedPromoCode && storedPromoCode !== promoCode) {
          setPromoCode(storedPromoCode);
      }
  }, [storedPromoCode]);

  // Auto-apply stored promo code when location becomes available
  useEffect(() => {
      if (storedPromoCode && !appliedPromo && selectedLocation?.location_id && !loading) {
          // Only try to apply if not already processing and not applied
          applyPromo(storedPromoCode);
      }
  }, [storedPromoCode, selectedLocation?.location_id, appliedPromo, loading]);

  // Fetch active promotions for display
  useEffect(() => {
      promotionService.getActivePromotions(selectedLocation?.location_id)
        .then(promos => setActivePromotions(promos))
        .catch(err => console.error(err));
  }, [selectedLocation?.location_id]);

  // Handle URL params
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("promo");
      if (code) {
        setPromoCode(code);
        // Apply and store
        if (selectedLocation?.location_id) {
             applyPromo(code);
        } else {
            // If no location, at least store it in cart state so it's ready when they do select one
            setStoredPromoCode(code);
        }
      }
    }
  }, [selectedLocation?.location_id]); // Re-run if location changes and we have a code

  const applyPromo = useCallback(async (code: string) => {
    if (!code) return;
    
    if (!selectedLocation?.location_id) {
        setError("Please select a location first");
        return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
        const result = await promotionService.validatePromo(code, cartTotal, selectedLocation.location_id);
        if (result.isValid && result.promotion) {
            setAppliedPromo(result.promotion);
            setDiscountAmount(result.discountAmount || 0);
            setPromoCode(code);
            setStoredPromoCode(code); // Persist in cart store
        } else {
            setAppliedPromo(null);
            setDiscountAmount(0);
            setError(result.error || "Invalid promotion");
            // Don't clear stored code immediately on error to allow retry, 
            // but if it's invalid, maybe we should? 
            // keeping it for now so user sees what they typed
        }
    } catch (err) {
        setError("Failed to apply promotion");
        console.error(err);
    } finally {
        setLoading(false);
    }
  }, [cartTotal, selectedLocation?.location_id, setStoredPromoCode]);

  const removePromo = useCallback(() => {
      setAppliedPromo(null);
      setDiscountAmount(0);
      setPromoCode("");
      setStoredPromoCode(undefined); // Clear from cart store
      setError(null);
      
      // Also clear from URL if present
      if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          if (url.searchParams.has("promo")) {
              url.searchParams.delete("promo");
              window.history.replaceState({}, "", url.toString());
          }
      }
  }, [setStoredPromoCode]);

  // Re-validate locally when cart total changes
  useEffect(() => {
      if (!appliedPromo) return;
      
      // Re-check minimum purchase
      if (appliedPromo.min_purchase_amount) {
           const minCents = appliedPromo.min_purchase_amount * 100;
           if (cartTotal < minCents) {
               setError(`Minimum purchase of $${appliedPromo.min_purchase_amount.toFixed(2)} required`);
               setDiscountAmount(0);
               return;
           }
      }
      
      setError(null); 
      
      // Re-calculate discount
      let amount = 0;
      if (appliedPromo.promotion_type_id === 1) { // Percentage
          amount = Math.floor(cartTotal * (appliedPromo.discount_value / 100));
      } else if (appliedPromo.promotion_type_id === 2) { // Fixed
          amount = appliedPromo.discount_value * 100;
          if (amount > cartTotal) amount = cartTotal;
      }
      setDiscountAmount(amount);

  }, [cartTotal, appliedPromo]);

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
