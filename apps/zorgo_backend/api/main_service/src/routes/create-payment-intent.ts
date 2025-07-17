import express from 'express';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const router = express.Router();

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Stripe client
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// Types from original code
interface OrderedItemData {
  item_id: number;
  quantity: number;
  modifications: Array<{
    modification_id: number;
  }>;
  comments?: string;
}

interface PromoValidationResult {
  valid: boolean;
  promotion?: any;
  message?: string;
}

interface PromotionData {
  id: number;
  name: string;
  discount_value: number;
  promotion_type_id: number;
  location_id?: number;
  item_id?: number;
  franchise_id: number;
  start_date: string;
  end_date: string;
}

// Utility functions
async function validatePromoCode(
  supabase: any,
  promoCode: string,
  franchiseId: number,
  locationId?: number,
  itemIds?: number[]
): Promise<PromoValidationResult> {
  if (!promoCode) {
    return { valid: false, promotion: undefined };
  }

  const currentDate = new Date().toISOString();

  const { data: promo, error } = await supabase
    .from("promotions")
    .select("*")
    .eq("name", promoCode)
    .eq("franchise_id", franchiseId)
    .lte("start_date", currentDate)
    .gte("end_date", currentDate)
    .order("start_date", { ascending: false })
    .limit(1)
    .single();

  if (error || !promo) {
    return {
      valid: false,
      message: error?.message || "Invalid or expired promo code.",
    };
  }

  const promotion = promo as PromotionData;

  if (promotion.location_id && promotion.location_id !== locationId) {
    return {
      valid: false,
      message: "This promo code is not valid at this location.",
    };
  }
  if (promotion.item_id && (!itemIds || !itemIds.includes(promotion.item_id))) {
    return {
      valid: false,
      message: "This promo code does not apply to the selected items.",
    };
  }
  if (!promotion.promotion_type_id || promotion.discount_value <= 0) {
    return { valid: false, message: "Invalid promotion details." };
  }

  return {
    valid: true,
    message: "Promo code applied successfully!",
    promotion,
  };
}

async function calculateCartPrice(
  supabase: any,
  cart: OrderedItemData[],
  franchiseId: number,
  promoCode?: string
): Promise<number> {
  let amount = 0;
  try {
    // Fetch item prices
    const itemIds = cart.map((item) => item.item_id);
    const { data: itemsData, error: itemsError } = await supabase
      .from("items")
      .select("item_id, price")
      .in("item_id", itemIds);

    if (itemsError) {
      throw new Error(`Supabase error fetching item prices: ${itemsError.message}`);
    }
    if (!itemsData || itemsData.length === 0) {
      throw new Error("No items found for the given item IDs");
    }

    const itemPriceMap = new Map(
      itemsData.map((item: any) => [item.item_id, item.price])
    );

    // Fetch modification prices
    let modificationPriceMap = new Map<number, number>();
    const modificationIds = cart
      .flatMap((item) => item.modifications || [])
      .map((mod) => mod.modification_id);

    if (modificationIds.length > 0) {
      const { data: modificationsData, error: modificationsError } =
        await supabase
          .from("modifications")
          .select("modification_id, price")
          .in("modification_id", modificationIds);

      if (modificationsError) {
        throw new Error(`Supabase error fetching modification prices: ${modificationsError.message}`);
      }
      if (!modificationsData || modificationsData.length === 0) {
        throw new Error("No modifications found for the given modification IDs");
      }

      modificationPriceMap = new Map(
        modificationsData.map((mod: any) => [mod.modification_id, mod.price])
      );
    }

    // Calculate the base amount (subtotal) in cents
    for (const item of cart) {
      const price = itemPriceMap.get(item.item_id);
      if (price === undefined) {
        throw new Error(`Price not found for item ID: ${item.item_id}`);
      }
      const priceValue = typeof price === 'number' ? price : 0;
      amount += item.quantity * priceValue * 100;

      // Add the modifications
      for (const mod of item.modifications) {
        const modPrice = modificationPriceMap.get(mod.modification_id);
        if (modPrice === undefined) {
          throw new Error(`Price not found for modification ID: ${mod.modification_id}`);
        }
        amount += modPrice * item.quantity;
      }
    }

    // Apply promotion if promoCode is provided
    let discount = 0;
    if (promoCode) {
      const { valid, promotion, message } = await validatePromoCode(
        supabase,
        promoCode,
        franchiseId
      );

      if (!valid) {
        console.error("Error fetching promotion:", message);
      } else if (promotion) {
        if (promotion.promotion_type_id === 1) {
          // percentage
          discount = amount * (promotion.discount_value / 100);
        } else if (promotion.promotion_type_id === 2) {
          // fixed
          discount = promotion.discount_value;
        }
      }
    }

    const finalAmount = Math.max(amount - discount, 0);
    return finalAmount;
  } catch (err: any) {
    console.error("Error calculating cart price:", err.message);
    throw new Error(`Error in calculateCartPrice: ${err.message}`);
  }
}

async function getStripeAccountIdForLocation(
  supabase: any,
  locationId: string
): Promise<string> {
  try {
    const { data: locationData, error: locationError } = await supabase
      .from("locations")
      .select("stripe_account_id")
      .eq("location_id", locationId)
      .single();

    if (locationError) throw locationError;

    if (!locationData || !locationData.stripe_account_id) {
      throw new Error(`Stripe account not found for location ID: ${locationId}`);
    }

    return locationData.stripe_account_id;
  } catch (err: any) {
    console.error("Error fetching Stripe Account ID:", err.message);
    throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
  }
}

async function createTemporaryOrder(
  supabase: any,
  cart: OrderedItemData[],
  locationId: number,
  timeRequested: number,
  promotionId?: number
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("temporary_orders")
      .insert([
        {
          cart: cart,
          location_id: locationId,
          time_requested: timeRequested,
          promotion_id: promotionId,
        },
      ])
      .select("temporary_order_id")
      .single();

    if (error) throw new Error(error.message);

    console.log("Temporary order created with ID:", data.temporary_order_id);
    return data.temporary_order_id;
  } catch (err: any) {
    console.error("Supabase insert error:", err.message);
    throw new Error(`Failed to store temporary order - ${err.message}`);
  }
}

function calculateApplicationFee(amount: number, paymentType: string): number {
  const upperPaymentType = paymentType.toUpperCase();

  if (upperPaymentType === "ONLINE") {
    return Math.floor(0.02 * amount);
  } else if (upperPaymentType === "POS") {
    return Math.floor(0.01 * amount);
  } else {
    throw new Error(`Invalid payment type: ${paymentType}. Must be 'POS' or 'Online'.`);
  }
}

async function createPaymentIntent(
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
      paymentIntentParams.payment_method_types = ["card_present"];
      paymentIntentParams.capture_method = "automatic";
    } else if (upperPaymentType === "ONLINE") {
      paymentIntentParams.automatic_payment_methods = {
        enabled: true,
        allow_redirects: "never",
      };
    } else {
      throw new Error(`Unsupported paymentType '${paymentType}'. Expected 'POS' or 'ONLINE'.`);
    }

    if (applicationFeeAmount > 0) {
      paymentIntentParams.application_fee_amount = applicationFeeAmount;
    }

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

// Health check for this specific route
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'create-payment-intent',
    timestamp: new Date().toISOString()
  });
});

// Create payment intent endpoint
router.post('/', async (req: any, res: any) => {
  // Development CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const {
      cart,
      time,
      promoCode,
      locationId,
      paymentType,
      franchiseId,
    }: {
      cart: OrderedItemData[];
      time: number;
      promoCode?: string;
      locationId: string;
      paymentType: string;
      franchiseId: number;
    } = req.body;

    if (!locationId) {
      res.status(400).json({ error: "Missing locationId in request body" });
      return;
    }

    if (!paymentType) {
      res.status(400).json({ error: "Missing paymentType in request body" });
      return;
    }

    if (!franchiseId) {
      res.status(400).json({ error: "Missing franchiseId in request body" });
      return;
    }

    if (!cart || cart.length === 0) {
      console.log("Cart is empty, payment intent was not created.");
      res.status(200).json({});
      return;
    }

    try {
      // Get Stripe account ID for the location
      const stripeAccountId = await getStripeAccountIdForLocation(supabase, locationId);

      // Validate promo code and get promotion data
      const { promotion } = await validatePromoCode(
        supabase,
        promoCode || "",
        franchiseId
      );

      // Create temporary order
      const orderId = await createTemporaryOrder(
        supabase,
        cart,
        parseInt(locationId),
        time,
        promotion?.id
      );

      // Calculate cart total with tax
      const cartAmount = promoCode
        ? await calculateCartPrice(supabase, cart, franchiseId, promoCode)
        : await calculateCartPrice(supabase, cart, franchiseId);

      const amount = Math.ceil(cartAmount * 1.06);
      console.log("Calculated cart total (in cents, after tax):", amount);

      // Create payment intent
      const paymentIntent = await createPaymentIntent(
        amount,
        orderId,
        locationId,
        paymentType,
        stripeAccountId
      );

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntent: {
          id: paymentIntent.id,
          amount: paymentIntent.amount,
          currency: paymentIntent.currency,
          status: paymentIntent.status,
        },
      });
    } catch (err: any) {
      console.error("Payment intent creation error:", err.message);
      res.status(500).json({
        error: err.message,
      });
      return;
    }
  } catch (error: any) {
    console.error("Payment intent creation error:", error);
    res.status(500).json({
      error: "Failed to create payment intent",
      details: error.message,
    });
  }
});

// OPTIONS handler for CORS
router.options('/', (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.status(200).end();
});

export default router;