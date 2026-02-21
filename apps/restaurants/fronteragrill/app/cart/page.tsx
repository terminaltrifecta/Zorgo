"use client";

import "bootstrap/dist/css/bootstrap.css";
import React, { useEffect, useMemo, useState } from "react";
import CartItem from "../components/Cart/CartItem";
import Dropdown from "../components/Dropdown";
import { isClosed } from "../utils/menuUtils";
import Button from "../components/Button";
import { useCart, useLocation, usePromotions } from "@zorgo-website-core";
import { useRouter } from "next/navigation";
import PromoCode from "../components/PromoCode";

export default function Cart() {
  const router = useRouter();
  const { selectedLocation } = useLocation();
  const { items, total: cartTotal, setCustomer, getOrder } = useCart();
  const {
    promoCode,
    applyPromo,
    removePromo,
    appliedPromo,
    discountAmount,
    error: promoError,
    loading: promoLoading,
  } = usePromotions();

  const location = selectedLocation;
  const closed = location
    ? isClosed(new Date(), location, location.force_close)
    : true;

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

  const cart = getOrder();
  const itemCount = items.length;

  // Calculate totals with discount
  const subtotal = cartTotal / 100;
  const discount = discountAmount / 100;
  const discountedSubtotal = subtotal - discount;
  const tax = discountedSubtotal * 0.06;
  const total = discountedSubtotal + tax;
	const serviceFee = total * 0.02

  const customer = cart.customer;

  // Validation functions
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    const digitsOnly = phone.replace(/\D/g, "");
    return digitsOnly.length === 10 || digitsOnly.length === 11;
  };

  const [isTosAgreed, setIsTosAgreed] = useState(false);
  const [allowMarketing, setAllowMarketing] = useState(false);

  const isFormValid = useMemo(() => {
    return (
      firstName.trim() !== "" &&
      lastName.trim() !== "" &&
      email.trim() !== "" &&
      phone.trim() !== "" &&
      validateEmail(email) &&
      validatePhone(phone) &&
      isTosAgreed
    );
  }, [firstName, lastName, email, phone, isTosAgreed]);

  const getValidationErrors = useMemo(() => {
    const errors: string[] = [];
    if (!validateEmail(email) && email.trim() !== "")
      errors.push("Your email is invalid");
    if (!validatePhone(phone) && phone.trim() !== "")
      errors.push("Your phone number is invalid");
    return errors;
  }, [email, phone]);

  const formatPhoneNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    const hasCountryCode = cleaned.length > 10;
    const digitsForMask = hasCountryCode ? cleaned.slice(1) : cleaned;
    const match = digitsForMask.match(/^(\d{0,3})(\d{0,3})(\d{0,4})$/);
    if (!match) return value;
    const [, area, prefix, line] = match;
    let formatted = "";

    // Only add formatting when there are digits after the formatting character
    if (area && area.length === 3 && prefix) {
      // We have area code and at least one prefix digit - add parentheses
      formatted = `(${area}) ${prefix}`;
      // Only add hyphen if we have prefix AND line digits
      if (prefix.length === 3 && line) {
        formatted += `-${line}`;
      }
    } else {
      // Less than 3 area digits, or no prefix yet - just show raw digits
      formatted = area || "";
      if (prefix) formatted += prefix;
      if (line) formatted += line;
    }

    if (hasCountryCode) formatted = `+1 ${formatted}`;
    return formatted;
  };

  // Initialize customer state from cart
  useEffect(() => {
    if (customer.first_name) setFirstName(customer.first_name);
    if (customer.last_name) setLastName(customer.last_name);
    if (customer.email) setEmail(customer.email);
    if (customer.phone) {
      const formatted = formatPhoneNumber(customer.phone);
      setPhone(formatted);
    }
    if (customer.allow_marketing === true) {
      setAllowMarketing(true);
    }
  }, []); // Only run once on mount

  return (
    <div className="p-4">
      <div className="fs-1">Shopping Cart</div>
      <div className="fs-3 fw-light">Total Items: {itemCount}</div>
      {items.length === 0 ? (
        <p>The cart is empty.</p>
      ) : (
        items.map((item, i: number) => (
          <CartItem key={i} item={item} index={i} />
        ))
      )}

      <br />
      <div className="bg-brandwhite whiteBorder p-4 space-y-4">
        <div className="">
          <div className="text-sm text-slate-500">
            Subtotal: ${subtotal.toFixed(2)}
          </div>

          {appliedPromo && (
            <div className="text-sm text-green-600 flex justify-between">
              <span>Discount ({appliedPromo.name}):</span>
              <span>-${discount.toFixed(2)}</span>
            </div>
          )}

          <div className="text-sm text-slate-500">Taxes and Fees: ${(tax + serviceFee).toFixed(2)}</div>
          <div className="text-lg">Total: ${total.toFixed(2)}</div>
        </div>

        {/* Customer Information Form */}
        <div className="space-y-4">
          <div className="text-lg font-semibold">Customer Information</div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => {
                const newValue = e.target.value;
                setFirstName(newValue);
                setCustomer({ ...customer, first_name: newValue });
                if (errors.firstName)
                  setErrors((prev) => ({ ...prev, firstName: false }));
              }}
              onBlur={() => {
                if (firstName.trim() === "") {
                  setErrors((prev) => ({ ...prev, firstName: true }));
                }
              }}
              className={`flex-1 p-3 rounded-xl border ${
                errors.firstName
                  ? "border-red-500 bg-red-100"
                  : "border-slate-300"
              }`}
              placeholder="First Name"
            />
            <input
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => {
                const newValue = e.target.value;
                setLastName(newValue);
                setCustomer({ ...customer, last_name: newValue });
                if (errors.lastName)
                  setErrors((prev) => ({ ...prev, lastName: false }));
              }}
              onBlur={() => {
                if (lastName.trim() === "") {
                  setErrors((prev) => ({ ...prev, lastName: true }));
                }
              }}
              className={`flex-1 p-3 rounded-xl border ${
                errors.lastName
                  ? "border-red-500 bg-red-100"
                  : "border-slate-300"
              }`}
              placeholder="Last Name"
            />
          </div>
          <input
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setCustomer({ ...customer, email: e.target.value });
              if (errors.email)
                setErrors((prev) => ({ ...prev, email: false }));
            }}
            onBlur={() => {
              if (!validateEmail(email)) {
                setErrors((prev) => ({ ...prev, email: true }));
              }
            }}
            className={`w-full p-3 rounded-xl border ${
              errors.email ? "border-red-500 bg-red-100" : "border-slate-300"
            }`}
            placeholder="Email Address"
            type="email"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/\D/g, "");
              const formatted = formatPhoneNumber(digitsOnly);
              setPhone(formatted);
              setCustomer({ ...customer, phone: digitsOnly });
              if (errors.phone)
                setErrors((prev) => ({ ...prev, phone: false }));
            }}
            onBlur={() => {
              if (!validatePhone(phone)) {
                setErrors((prev) => ({ ...prev, phone: true }));
              }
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
          <PromoCode
            onApply={applyPromo}
            onRemove={removePromo}
            appliedPromo={appliedPromo}
            discountAmount={discountAmount}
            error={promoError}
            loading={promoLoading}
            currentCode={promoCode}
          />

          {/* Required Terms of Service Checkbox */}
          <div className="flex items-start space-x-2 px-1">
            <input
              type="checkbox"
              id="tos-agreement"
              checked={isTosAgreed}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsTosAgreed(checked);
              }}
              className="mt-1 w-4 h-4 rounded border-slate-300 text-brandred focus:ring-brandred"
              required
            />
            <label
              htmlFor="tos-agreement"
              className="text-sm text-slate-600 leading-tight"
            >
              <strong>I agree to the{" "}
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline">
                Terms of Service
              </a>{" "}
              and{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline">
                Privacy Policy
              </a>
              </strong> (required to place an order)
            </label>
          </div>

          {/* Optional SMS Marketing Checkbox */}
          <div className="flex items-start space-x-2 px-1">
            <input
              type="checkbox"
              id="sms-consent"
              checked={allowMarketing}
              onChange={(e) => {
                const checked = e.target.checked;
                setAllowMarketing(checked);
                setCustomer({ ...customer, allow_marketing: checked });
              }}
              className="mt-1 w-4 h-4 rounded border-slate-300 text-brandred focus:ring-brandred"
            />
            <label
              htmlFor="sms-consent"
              className="text-sm text-slate-600 leading-tight"
            >
              <em>(Optional)</em> Check this to receive promotions and special offers via text message.{" "}
              <a href="/terms#sms-consent" target="_blank" rel="noopener noreferrer" className="underline text-xs">
                View details
              </a>
            </label>
          </div>

          {closed ? (
            <Button disabled variant="bigRed" className="h-[4.5rem] p-3">
              Not accepting orders
            </Button>
          ) : (
            <>
              <Button
                disabled={!isFormValid || items.length === 0}
                variant="bigRed"
                className={`h-[4.5rem] p-3 ${!isFormValid || items.length === 0 ? "bg-black cursor-not-allowed" : ""}`}
                onClick={() => router.push("/payment")}
              >
                Checkout
              </Button>
              {!isFormValid && getValidationErrors.length > 0 && (
                <div className="text-red-500 text-sm space-y-1 px-2">
                  {getValidationErrors.map((error, index) => (
                    <div key={index}>• {error}</div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <br />
    </div>
  );
}
