/**
 * Zorgo-specific payment utilities used across multiple applications
 * These functions contain business logic specific to Zorgo's payment processing
 */

import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export function calculateApplicationFee(
  amount: number,
  paymentType: string
): number {
  const upperPaymentType = paymentType.toUpperCase();

  if (upperPaymentType === "ONLINE") {
    return Math.floor(0.02 * amount);
  } else if (upperPaymentType === "POS") {
    return Math.floor(0.01 * amount);
  } else {
    throw new Error(
      `Invalid payment type: ${paymentType}. Must be 'POS' or 'Online'.`
    );
  }
}

export async function createPaymentIntent(
  amount: number,
  orderId: number,
  locationId: string,
  paymentType: string,
  stripeAccountId: string
): Promise<Stripe.PaymentIntent> {
  const applicationFeeAmount = calculateApplicationFee(amount, paymentType);

  console.log("Preparing to create PaymentIntent with:");
  console.log(`  Stripe Account ID (Destination): ${stripeAccountId}`);
  console.log(`  Payment Type: ${paymentType}`);
  console.log(`  Final Amount (cents): ${amount}`);
  console.log(`  Application Fee Amount (cents): ${applicationFeeAmount}`);

  try {
    // Base parameters shared across all payment flows
    const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
      amount,
      currency: "usd",
      metadata: {
        internal_order_id: orderId.toString(),
        location_id: locationId,
        payment_type: paymentType,
      },
    } as Stripe.PaymentIntentCreateParams;

    const upperPaymentType = paymentType.toUpperCase();

    if (upperPaymentType === "POS") {
      // Terminal (in-person) payments require `card_present` method types
      paymentIntentParams.payment_method_types = ["card_present"];
      // For most in-person flows, automatic capture is acceptable. If you
      // migrate to tip-adjust or partial capture later, switch to "manual".
      paymentIntentParams.capture_method = "automatic";
    } else if (upperPaymentType === "ONLINE") {
      // Online payments can rely on Automatic Payment Methods so that Stripe
      // dynamically presents eligible payment types. Explicitly disallow
      // redirect-based methods because they are not supported in our flow.
      paymentIntentParams.automatic_payment_methods = {
        enabled: true,
        allow_redirects: "never",
      };
    } else {
      throw new Error(
        `Unsupported paymentType '${paymentType}'. Expected 'POS' or 'ONLINE'.`
      );
    }

    if (applicationFeeAmount > 0) {
      paymentIntentParams.application_fee_amount = applicationFeeAmount;
    }

    // Create PaymentIntent directly on the connected account for application fees
    const paymentIntent = await stripe.paymentIntents.create(
      paymentIntentParams,
      {
        stripeAccount: stripeAccountId,
      }
    );

    console.log("PaymentIntent created successfully:", paymentIntent.id);
    return paymentIntent;
  } catch (err: any) {
    console.error("Stripe PaymentIntent error:", err.message);
    throw new Error(`Failed to create payment intent - ${err.message}`);
  }
}
