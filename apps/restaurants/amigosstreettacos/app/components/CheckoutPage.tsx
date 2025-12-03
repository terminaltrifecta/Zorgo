"use client";

import {
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import React from "react";
import { useCheckout, useLocation } from "@zorgo-website-core";
import PromoCode from "./PromoCode";

export default function CheckoutPage({
  amount,
  clientSecret,
  promoProps,
}: {
  amount: number;
  clientSecret: string;
  promoProps?: any;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { handleSubmit, errorMessage, loading, paymentElementOptions } =
    useCheckout({ stripe, elements });
  const { selectedLocation } = useLocation();

  const baseUrl = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3002";

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    handleSubmit(
      event,
      `${baseUrl}/payment-processed?amount=${amount}`,
      clientSecret
    );
  };

  return (
    <form
      onSubmit={onSubmit}
      className="grid h-fit space-y-4 p-4 rounded-2xl bg-amigoswhite"
    >
      <div className="text-3xl text-center font-bold tracking-wide">
        Complete Your Payment
      </div>

      {promoProps && (
        <div className="flex justify-center w-full">
          <PromoCode {...promoProps} />
        </div>
      )}

      <PaymentElement options={paymentElementOptions} />
      {errorMessage && (
        <div className="text-red-500 text-sm">
          {errorMessage.split(" • ").map((message, index) => (
            <div key={index}>• {message}</div>
          ))}
        </div>
      )}

      <div className="text-lg">
        This order will be placed at the {selectedLocation?.name} location. If
        you would like to change this, go back to the menu and refresh the site.
      </div>

      <button
        type="submit"
        disabled={loading}
        className="text-amigoswhite text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl max-h-32 transition duration-200 bg-amigosblack hover:text-amigosblack hover:bg-amigoswhite hover:shadow-md"
      >
        <div className="flex items-center justify-center p-4">
          {loading ? "Processing ..." : `Pay $${amount.toFixed(2)}`}
        </div>
      </button>
    </form>
  );
}
