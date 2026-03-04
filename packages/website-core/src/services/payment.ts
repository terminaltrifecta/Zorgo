import type { Order, Location, Customer } from "@zorgo/universal/interfaces";
import type { Stripe, StripeElements } from "@stripe/stripe-js";
import { formatPhoneForStripe } from "../utils/phoneUtils";
import { supabase } from "@zorgo/universal/utils/supabase";
import { API_BASE_URL } from "@zorgo/universal/constants";

export function createPaymentService(config?: { apiBaseUrl?: string; apiKey?: string }) {
  
  const apiBaseUrl = config?.apiBaseUrl || API_BASE_URL;
  const apiKey = config?.apiKey;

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
      if (!process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY) {
        throw new Error(
          "Zorgo Stripe publishable key is not configured. Please set NEXT_PUBLIC_STRIPE_PUBLIC_KEY ."
        );
      }
      return process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY;
    },

    createOrder: async (
      order: Order,
      location: Location
    ): Promise<number> => {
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
        method_id: 2, // website
      };

      const response = await fetch(`${apiBaseUrl}/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey && { "X-Zorgo-Api-Key": apiKey }),
        },
        body: JSON.stringify({
          order: orderData
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      return data.orderId;
    },

    createPaymentIntent: async (
      order: Order,
      location: Location,
      tipAmount?: number
    ): Promise<{ clientSecret: string; amount: number; orderId: number }> => {
      // Step 1: Create the order first
      const paymentService = createPaymentService(config);
      const orderId = await paymentService.createOrder(order, location);

      // Step 2: Create payment intent with orderId
      const response = await fetch(`${apiBaseUrl}/create-payment-intent`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(apiKey && { "X-Zorgo-Api-Key": apiKey }),
        },
        body: JSON.stringify({
          orderId,
          tipAmount,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      // Backend returns charges object with total field (amount in cents)
      // The charge object structure: { subtotal, tax, service_fee, total, discount, tip }
      const amount = data.charges?.total ?? data.amount ?? 0;
      
      if (!amount || amount === 0) {
        console.warn("[PAYMENT] No amount found in response, using fallback calculation");
      }
      
      return {
        clientSecret: data.clientSecret,
        amount: amount, // Amount in cents
        orderId,
      };
    },

    createPaymentIntentForOrder: async (
      orderId: number,
      tipAmount?: number
    ): Promise<{ clientSecret: string; amount: number }> => {
      const response = await fetch(`${apiBaseUrl}/create-payment-intent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey && { "X-Zorgo-Api-Key": apiKey }),
        },
        body: JSON.stringify({ orderId, tipAmount }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      const amount = data.charges?.total ?? data.amount ?? 0;
      return { clientSecret: data.clientSecret, amount };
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
