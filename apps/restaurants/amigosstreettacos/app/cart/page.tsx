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
import { setCustomer } from "@/slices/cartSlice";
import Button from "../components/Button";
import { supabase } from "../supabase";

export default function Cart() {
  const dispatch = useAppDispatch();

  const [closed, setClosed] = useState(true);
  const [showAddOnsModal, setShowAddOnsModal] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({
    firstName: false,
    lastName: false,
    email: false,
    phone: false,
  });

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
  const customer = useAppSelector((state: RootState) => state.cart.customer);

  useEffect(() => {
    const location = locationState.locations.find(
      (loc) => loc.location_id === locationState.selectedLocation
    );
    // setClosed(isClosed(new Date(), location!, location?.force_close));
    setClosed(false);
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
    return subtotal * 0.06; // 6% tax
  }, [subtotal]);

  const total = useMemo(() => {
    return subtotal - savings + tax;
  }, [subtotal, savings, tax]);

  const formatPhoneNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    const hasCountryCode = cleaned.length > 10;
    const digitsForMask = hasCountryCode ? cleaned.slice(1) : cleaned;
    const match = digitsForMask.match(/^(\d{0,3})(\d{0,3})(\d{0,4})$/);
    if (!match) return value;
    const [, area, prefix, line] = match;
    let formatted = "";
    if (area) formatted = `(${area}`;
    if (area && area.length === 3) formatted += ") ";
    if (prefix) formatted += prefix;
    if (prefix && prefix.length === 3) formatted += "-";
    if (line) formatted += line;
    if (hasCountryCode) formatted = `+1 ${formatted}`;
    return formatted;
  };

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
            price={(item.price)}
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

        {/* Customer Information Form */}
        <div className="space-y-4">
          <div className="text-lg font-semibold">Customer Information</div>
          <div className="flex space-x-4">
            <input
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                dispatch(setCustomer({ first_name: e.target.value }));
                setErrors((prev) => ({ ...prev, firstName: false }));
              }}
              className={`flex-1 p-3 rounded-xl border ${
                errors.firstName ? "border-red-500 bg-red-100" : "border-slate-300"
              }`}
              placeholder="First Name"
            />
            <input
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                dispatch(setCustomer({ last_name: e.target.value }));
                setErrors((prev) => ({ ...prev, lastName: false }));
              }}
              className={`flex-1 p-3 rounded-xl border ${
                errors.lastName ? "border-red-500 bg-red-100" : "border-slate-300"
              }`}
              placeholder="Last Name"
            />
          </div>
          <input
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              dispatch(setCustomer({ email: e.target.value }));
              setErrors((prev) => ({ ...prev, email: false }));
            }}
            className={`w-full p-3 rounded-xl border ${
              errors.email ? "border-red-500 bg-red-100" : "border-slate-300"
            }`}
            placeholder="Email Address"
            type="email"
          />
          <input
            type="tel"
            value={formatPhoneNumber(phone)}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/\D/g, "");
              setPhone(digitsOnly);
              dispatch(setCustomer({ phone: digitsOnly }));
              setErrors((prev) => ({ ...prev, phone: false }));
            }}
            className={`w-full p-3 rounded-xl border ${
              errors.phone ? "border-red-500 bg-red-100" : "border-slate-300"
            }`}
            placeholder="(555) 123-4567"
            maxLength={17}
          />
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
