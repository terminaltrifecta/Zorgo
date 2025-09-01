"use client";

import {
  useElements,
  useStripe,
  PaymentElement,
  AddressElement,
} from "@stripe/react-stripe-js";
import React, { useState } from "react";
import { StripePaymentElementOptions } from "@stripe/stripe-js";
import { useAppSelector } from "@/lib/hooks";
import { RootState } from "@/lib/store";

export default function CheckoutPage({ amount, clientSecret }: any) {
  const stripe = useStripe();
  const elements = useElements();

  const [errorMessage, setErrorMessage] = useState<string>();
  const [loading, setLoading] = useState(false);


  //retrieves location info
  const locationState = useAppSelector((state: RootState) => state.location);
  const customer = useAppSelector((state: RootState) => state.cart.customer);
  const location = locationState.locations.find(
    (loc) => loc.location_id === locationState.selectedLocation
  );

  const paymentElementOptions: StripePaymentElementOptions = {
    layout: "accordion",
    fields: {
      billingDetails: {
        name: "auto",
        email: "auto",
      },
    },
  };


  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    // Validate customer data from Redux
    if (!customer.first_name || !customer.last_name || !customer.email || !customer.phone) {
      setErrorMessage("Please fill out all customer information on the cart page.");
      setLoading(false);
      return;
    }

    if (!stripe || !elements) {
      setLoading(false);
      return;
    }

    const { error: submitError } = await elements.submit();

    if (submitError) {
      setErrorMessage(submitError.message);
      setLoading(false);
      return;
    }

    const baseUrl = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3002";
    const { error } = await stripe.confirmPayment({
      elements,
      clientSecret,
      confirmParams: {
        return_url: `${baseUrl}/payment-processed?amount=${amount}`,
        payment_method_data: {
          billing_details: {
            name: customer.first_name + " " + customer.last_name,
            email: customer.email,
            phone: customer.phone.length === 11 ? `+${customer.phone}` : `+1${customer.phone}`,
          },
        },
      },
    });

    if (error) {
      setErrorMessage(error.message);
    }

    setLoading(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid h-fit space-y-4 p-4 rounded-2xl bg-amigoswhite"
    >
      <div className="text-3xl text-center font-bold tracking-wide">
        Complete Your Payment
      </div>
      {clientSecret && <PaymentElement options={paymentElementOptions} />}
      {errorMessage && (
        <div className="text-red-500 text-sm">
          {errorMessage.split(" • ").map((message, index) => (
            <div key={index}>• {message}</div>
          ))}
        </div>
      )}

      <div className="text-lg">
        This order will be placed at the {location?.name} location. If
        you would like to change this, go back to the menu and refresh the site.
      </div>

      <button
        disabled={!stripe || loading}
        className="text-amigoswhite text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl max-h-32 transition duration-200 bg-amigosblack hover:text-amigosblack hover:bg-amigoswhite hover:shadow-md"
      >
        <div className="flex items-center justify-center p-4">
          {loading ? "Processing ..." : `Pay $${amount.toFixed(2)}`}
        </div>
      </button>
    </form>
  );
}
