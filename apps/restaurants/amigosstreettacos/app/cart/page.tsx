"use client";

import "bootstrap/dist/css/bootstrap.css";
import React, { useEffect, useMemo, useState } from "react";
import { RootState } from "@/lib/store";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import CartItem from "../components/Cart/CartItem";
import { OrderedItemData } from "../interfaces";
import Dropdown from "../components/Dropdown";
import Link from "next/link";
import { isClosed, validatePromoCode } from "../utils/menuUtils";
import LastMinuteAddOnsModal from "../components/LastMinuteAddOnsModal";
import { ChevronsDown } from "lucide-react";
import PromoCode from "../components/PromoCode";
import { setSelectedPromotion } from "@/slices/promotionSlice";
import Button from "../components/Button";
import { supabase } from "../supabase";

export default function Cart() {
  const dispatch = useAppDispatch();

  const [closed, setClosed] = useState(true);
  const [showAddOnsModal, setShowAddOnsModal] = useState(false);

  const cart = useAppSelector((state: RootState) => state.cart.value);
  const itemCount = cart.reduce((a, v) => a + v.quantity, 0);
  const hours = useAppSelector((state: RootState) => state.menu.hours);
  const locationState = useAppSelector((state: RootState) => state.location);
  const promocode = useAppSelector(
    (state: RootState) => state.promotions.promocode
  );
  const selectedPromotion = useAppSelector(
    (state: RootState) => state.promotions.selectedPromotion
  );

  useEffect(() => {
    const location = locationState.locations.find(
      (loc) => loc.location_id === locationState.selectedLocation
    );
    setClosed(isClosed(new Date(), hours, location?.force_close));
  }, [hours, locationState]);

  const subtotal = useMemo(() => {
    return cart.reduce((a, v) => a + v.quantity * (v.price / 100), 0);
  }, [cart]);

  const savings = useMemo(() => {
    if (!selectedPromotion) return 0;
    if (selectedPromotion.promotion_type_id === 1) {
      // percentage
      return subtotal * (selectedPromotion.discount_value / 100);
    } else {
      // fixed
      return selectedPromotion.discount_value / 100;
    }
  }, [subtotal, selectedPromotion]);

  const tax = useMemo(() => {
    return subtotal * 0.08; // 8% tax
  }, [subtotal]);

  const total = useMemo(() => {
    return subtotal - savings + tax;
  }, [subtotal, savings, tax]);

  const onApplyPromotion = async (promoCode: string) => {
    try {
      const { valid, promotion, message } = await validatePromoCode(
        promoCode,
        1,
        locationState.selectedLocation || undefined,
        cart.map((item) => item.item_id)
      );

      if (valid && promotion) {
        dispatch(setSelectedPromotion(promotion));
        alert("Promo code applied successfully!");
      } else {
        alert(message || "Invalid promo code.");
      }
    } catch (error) {
      console.error("Error applying promo code:", error);
      alert("Error applying promo code.");
    }
  };

  return (
    <div className="p-4">
      <div className="fs-1">Shopping Cart</div>
      <div className="fs-3 fw-light">Total Items: {itemCount}</div>
      {cart.length === 0 ? (
        <p>The cart is empty.</p>
      ) : (
        cart.map((item: OrderedItemData, i: number) => (
          <CartItem
            key={item.item_name}
            item_name={item.item_name}
            item_index={i}
            price={(item.price).toFixed(2)}
            quantity={item.quantity}
            comments={item.comments}
            components={item.components}
          />
        ))
      )}

      <br />
      <div className="bg-amigoswhite whiteBorder p-4 space-y-4">
        <div className="">
          <div className="text-sm text-slate-500">
            Subtotal: ${subtotal.toFixed(2)}
          </div>
          {selectedPromotion && (
            <div className="text-sm text-red-500">
              Applied Savings: -${savings.toFixed(2)}
            </div>
          )}
          <div className="text-sm text-slate-500">Tax: ${tax.toFixed(2)}</div>
          <div className="text-lg">Total: ${total.toFixed(2)}</div>
        </div>

        <div className="buttonContainer flex flex-col space-y-4">
          <Dropdown />
          <PromoCode onApply={onApplyPromotion} />
          {closed ? (
            <Button disabled variant="bigRed" className="h-[4.5rem] p-3">
              Not accepting orders
            </Button>
          ) : (
            <Button
              variant="bigRed"
              className="h-[4.5rem] p-3"
              onClick={() => setShowAddOnsModal(true)}
            >
              Checkout
            </Button>
          )}
        </div>
        <LastMinuteAddOnsModal
          open={showAddOnsModal}
          onClose={() => setShowAddOnsModal(false)}
        />
      </div>
      <br />
    </div>
  );
}
