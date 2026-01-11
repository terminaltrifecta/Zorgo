"use client";

import React, { useEffect, useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import CheckoutPage from "../components/CheckoutPage";
import Image from "next/image";
import { usePayment, usePromotions } from "@zorgo-website-core";

export default function PaymentPage() {
  const {
    promoCode: hookPromoCode,
    applyPromo,
    removePromo,
    appliedPromo,
    discountAmount,
    error: promoError,
    loading: promoLoading,
  } = usePromotions();

  const {
    clientSecret,
    stripePromise,
    elementOptions,
    total,
    isLoading,
    error,
    isReady,
  } = usePayment({
    methodId: 2,
    taxRate: 0.06,
    //fallbackStripeAccountId: "acct_1QsWjfFNnWO2txyN", // For testing only
    promoCode: hookPromoCode,
  });

  const [elementsReady, setElementsReady] = useState(false);

  // Wait for Stripe Promise to resolve before rendering Elements
  useEffect(() => {
    if (stripePromise) {
      stripePromise
        .then(() => {
          setElementsReady(true);
        })
        .catch(() => {
          setElementsReady(false);
        });
    } else {
      setElementsReady(false);
    }
  }, [stripePromise]);

  if (isLoading) {
    return (
      <div className="flex justify-center bg-white min-h-[70dvh] p-4">
        <div className="w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center">
          Loading payment options...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center bg-white min-h-[70dvh] p-4">
        <div className="w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center text-red-500">
          Error: {error}
        </div>
      </div>
    );
  }

  if (!isReady || !clientSecret || !elementOptions || !elementsReady) {
    return (
      <div className="flex justify-center bg-white min-h-[70dvh] p-4">
        <div className="w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center">
          Setting up payment...
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center bg-white min-h-[70dvh] p-4">
      <div className="lg:w-[80dvw] space-x-4 space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2">
        <Elements stripe={stripePromise!} options={elementOptions}>
          <CheckoutPage
            amount={total}
            clientSecret={clientSecret}
            promoProps={{
              onApply: applyPromo,
              onRemove: removePromo,
              appliedPromo,
              discountAmount,
              error: promoError,
              loading: promoLoading,
              currentCode: hookPromoCode,
            }}
          />
        </Elements>

        <div className="">
          <Image
            src={"/static/assets/home/tacosdeal.jpeg"}
            alt=""
            className="img-fluid rounded-4 border border-5"
            width={1920}
            height={1080}
          />
        </div>
      </div>
    </div>
  );
}
