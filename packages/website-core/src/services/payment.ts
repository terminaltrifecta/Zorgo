import type { Order, Location, Customer } from "@zorgo/universal/interfaces";
import type { Stripe, StripeElements } from "@stripe/stripe-js";
import { formatPhoneForStripe } from "../utils/phoneUtils";
import { supabase } from "@zorgo/universal/utils/supabase";

// Zorgo's Stripe publishable key - replace with actual key
const ZORGO_STRIPE_PUBLISHABLE_KEY =
  "pk_test_51PxVgTP8aMsvVBkluJb8BSYMOXbZiKaxqTkFzkVMcw4shvcyLg57dWkEEv8urWfIyvvlTA6JdW4AWgGKuESS5p6N00ir0HBOox"; // TODO: Add Zorgo's Stripe publishable key here

export function createPaymentService(config?: { apiBaseUrl?: string }) {
  // Determine API base URL: use config if provided, otherwise check NODE_ENV
  const apiBaseUrl =
    config?.apiBaseUrl ||
    (process.env.NODE_ENV === "development"
      ? "https://railway.zorgotech.com"
      : "https://api.zorgotech.com");

  return {
    getStripeAccountIdForLocation: async (
      locationId: number
    ): Promise<string> => {
      const { data: locationData, error: locationError } = await supabase
        .from("locations")
        .select("stripe_account_id")
        .eq("location_id", locationId)
        .single();

      if (locationError) {
        throw new Error(
          `Failed to fetch Stripe account ID: ${locationError.message}`
        );
      }

      if (!locationData?.stripe_account_id) {
        throw new Error(
          `Location ${locationId} has no Stripe account configured`
        );
      }

      return locationData.stripe_account_id;
    },

    getStripePublishableKey: (): string => {
      if (!ZORGO_STRIPE_PUBLISHABLE_KEY) {
        throw new Error(
          "Zorgo Stripe publishable key is not configured. Please set ZORGO_STRIPE_PUBLISHABLE_KEY in the package."
        );
      }
      return ZORGO_STRIPE_PUBLISHABLE_KEY;
    },

    createPaymentIntent: async (
      order: Order,
      location: Location
    ): Promise<{ clientSecret: string; amount: number }> => {
      if (
        !order?.items?.length ||
        !location?.location_id ||
        order?.time_requested === undefined
      ) {
        throw new Error("Order, location, and time_requested are required");
      }

      const orderData = {
        ...order,
        location_id: location.location_id,
        method_id: 2,
      };

      const response = await fetch(`${apiBaseUrl}/create-payment-intent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: orderData,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      return {
        clientSecret: data.clientSecret,
        amount: data.amount,
      };
    },

    loadStripePromise: (
      stripePublishableKey: string,
      stripeAccountId: string
    ): Promise<Stripe | null> => {
      // Dynamic import but return Promise without awaiting
      return import("@stripe/stripe-js").then(({ loadStripe }) =>
        loadStripe(stripePublishableKey, {
          stripeAccount: stripeAccountId,
        })
      );
    },

    confirmPayment: async (
      stripe: Stripe,
      elements: StripeElements,
      clientSecret: string,
      returnUrl: string,
      customer: Customer
    ): Promise<{
      success: boolean;
      error?: string;
      paymentIntentId?: string;
    }> => {
      const { error } = await stripe.confirmPayment({
        elements,
        clientSecret,
        confirmParams: {
          return_url: returnUrl,
          payment_method_data: {
            billing_details: {
              name: `${customer.first_name} ${customer.last_name}`,
              email: customer.email,
              phone: formatPhoneForStripe(customer.phone),
            },
          },
        },
      });

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      const paymentIntent = await stripe.retrievePaymentIntent(clientSecret);

      return {
        success: true,
        paymentIntentId: paymentIntent.paymentIntent?.id,
      };
    },

    verifyPaymentStatus: (
      url: string | URL
    ): {
      succeeded: boolean;
      amount?: number;
      paymentIntentId?: string;
      error?: string;
    } => {
      const urlObj = typeof url === "string" ? new URL(url) : url;
      const redirectStatus = urlObj.searchParams.get("redirect_status");
      const paymentIntent = urlObj.searchParams.get("payment_intent");
      const amount = urlObj.searchParams.get("amount");

      if (!redirectStatus) {
        return {
          succeeded: false,
          error: "No payment status found in URL",
        };
      }

      if (redirectStatus === "succeeded") {
        return {
          succeeded: true,
          amount: amount ? parseFloat(amount) : undefined,
          paymentIntentId: paymentIntent || undefined,
        };
      }

      return {
        succeeded: false,
        error: `Payment ${redirectStatus}`,
        paymentIntentId: paymentIntent || undefined,
      };
    },
  };
}
