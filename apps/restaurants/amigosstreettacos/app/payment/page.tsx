"use client";

import React, { useEffect, useState } from "react";
import { loadStripe, StripeElementsOptions } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import CheckoutPage from "../components/CheckoutPage";
import Image from "next/image";
import { useAppSelector } from "@/lib/hooks";
import { RootState } from "@/lib/store";
import { calculateCartPrice } from "../utils/menuUtils";
import { getStripeAccountIdForLocation } from "../utils/menuUtils";

//ensures environmental variables are defined
if (process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY === undefined) {
  throw new Error("NEXT_PUBLIC_STRIPE_PUBLIC_KEY is not defined");
}

// This will hold the Stripe instance promise once the connected account ID is known
type StripePromise = ReturnType<typeof loadStripe> | null;

const API_SERVICES_BASE_URL =
  process.env.NODE_ENV === "development"
    ? "http://localhost:4000"
    : "https://api.zorgotech.com";

export default function PaymentPage() {
  //apply redux promotion code

  const [clientSecret, setClientSecret] = useState("");
  const [amount, setAmount] = useState(0);
  const [stripePromise, setStripePromise] = useState<StripePromise>(null);

  const cart = useAppSelector((state: RootState) => state.cart.value);
  const customer = useAppSelector((state: RootState) => state.cart.customer);
  const timeState = useAppSelector((state: RootState) => state.time);
  const promoCode = useAppSelector(
    (state: RootState) => state.promotions.selectedPromotion?.name
  );
  const locationId = useAppSelector(
    (state: RootState) => state.location.selectedLocation
  );

  // Calculate the cart total whenever the cart or promo changes
  useEffect(() => {
    calculateCartPrice(cart, promoCode).then((price) => {
      const adjustedPrice = parseFloat(((price / 100) * 1.06).toFixed(2));
      setAmount(adjustedPrice);
    });
  }, [cart, promoCode]);

  // Fetch connected account, create payment intent and initialise Stripe
  useEffect(() => {
    // Guard clause – ensure we have everything we need
    if (!cart?.length || !locationId || timeState === undefined) return;

    let isMounted = true;

    (async () => {
      try {
        // 1. Retrieve connected account for this location
        const stripeAccountId = await getStripeAccountIdForLocation(locationId);

        /* --- DEBUG LOGS -------------------------------------------------- */
        console.log(
          "[DEBUG] NEXT_PUBLIC_STRIPE_PUBLIC_KEY:",
          process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY
        );
        console.log(
          "[DEBUG] Connected account for location",
          locationId,
          ":",
          stripeAccountId
        );
        /* ----------------------------------------------------------------- */

        if (!isMounted) return;

        // 2. Load Stripe for that connected account
        const stripe = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY!, {
          stripeAccount: stripeAccountId,
        });

        setStripePromise(stripe);

        // Transform cart items to match backend OrderItem interface
        const transformedItems = cart.map((cartItem) => ({
          item_id: cartItem.item_id,
          quantity: cartItem.quantity,
          price: cartItem.price, // Already in cents
          components: cartItem.components.map((comp) => ({
            component_id: comp.component_id,
            servings_per_item: comp.quantity, // Map quantity to servings_per_item
            is_base: false, // User selections are not base components
            price_per_serving: comp.price, // Individual component price
            upcharge: comp.upcharge_price,
          })),
          selections: [], // TODO: Add rule-based selections if implemented
          notes: cartItem.comments || undefined,
        }));

        const order = {
          customer: {
            first_name: customer.first_name,
            last_name: customer.last_name,
            phone: customer.phone.replace(/\D/g, ""), // Strip non-digits
            email: customer.email,
          },
          location_id: locationId,
          method_id: 2, // Website
          type_id: 2, // Takeout
          items: transformedItems,
          requested_time: timeState,
        };

        console.log("Order:", order);

        // 3. Create the payment intent on the backend
        const response = await fetch(
          `${API_SERVICES_BASE_URL}/create-payment-intent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              order: order,
            }),
          }
        );

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || `Server error: ${response.status}`);
        }

        const data = await response.json();

        /* --- DEBUG LOGS -------------------------------------------------- */
        console.log(
          "[DEBUG] PaymentIntent client_secret (first 20):",
          (data?.clientSecret || "").slice(0, 20)
        );
        /* ----------------------------------------------------------------- */

        if (isMounted) {
          setClientSecret(data.clientSecret);
        }
      } catch (error) {
        console.error("Payment setup failed:", error);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [cart, locationId, timeState, promoCode]);

  const elementOptions: StripeElementsOptions = {
    clientSecret,
    appearance: { theme: "flat" },
  };

  return (
    <div className="flex justify-center bg-white min-h-[70dvh] p-4">
      <div className="lg:w-[80dvw] space-x-4 space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2">
        {clientSecret && stripePromise ? (
          <Elements stripe={stripePromise} options={elementOptions}>
            <CheckoutPage amount={amount} clientSecret={clientSecret} />
          </Elements>
        ) : (
          <div className="w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center">
            Loading payment options...
          </div>
        )}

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
