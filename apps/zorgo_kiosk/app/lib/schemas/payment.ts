import { z } from 'zod';

// Cart item validation schema
export const CartItemSchema = z.object({
  stagingOrderItemId: z.number(),
  base_item_id: z.number().positive("Item ID must be positive"),
  item_name: z.string().min(1, "Item name is required"),
  category_id: z.number(),
  quantity: z.number().min(1, "Quantity must be at least 1").max(99, "Maximum quantity is 99"),
  base_price: z.number().positive("Price must be positive"),
  image: z.array(z.string()).optional(),
  comments: z.string().optional(),
  components: z.array(z.object({
    component_id: z.number(),
    component_name: z.string(),
    price: z.number(),
    quantity: z.number().min(1),
  })).default([]),
});

// Customer info validation schema
export const CustomerInfoSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
});

// Payment intent parameters validation schema
export const PaymentIntentParamsSchema = z.object({
  cart: z.object({
    items: z.array(CartItemSchema).min(1, "Cart cannot be empty"),
  }),
  time: z.number().min(1, "Time must be positive"),
  locationId: z.string().min(1, "Location ID is required"),
  franchiseId: z.number().positive("Franchise ID must be positive"),
  paymentType: z.enum(["CARD_PRESENT", "POS_SIMULATED"]).optional(),
  customerInfo: CustomerInfoSchema.optional(),
  promoCode: z.string().optional(),
});

// Reader connection parameters schema
export const ReaderConnectionSchema = z.object({
  locationId: z.string().min(1, "Location ID is required"),
  reader: z.object({
    id: z.string(),
    serialNumber: z.string().optional(),
    deviceType: z.string().optional(),
  }),
});

// Connection token request schema
export const ConnectionTokenRequestSchema = z.object({
  locationId: z.number().positive("Location ID must be positive"),
  schema: z.string().default("staging"),
});

// Phone number validation schema
export const PhoneNumberSchema = z.string()
  .regex(/^\d{10}$/, "Phone number must be exactly 10 digits")
  .transform((val) => val.replace(/\D/g, "")); // Strip non-digits

// Customer validation schema
export const CustomerSchema = z.object({
  phone_number: z.union([z.string(), z.number()]).optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  customer_id: z.number().optional(),
  points: z.number().optional(),
  ml_user_id: z.string().optional(),
});

// Type exports for use throughout the app
export type CartItem = z.infer<typeof CartItemSchema>;
export type CustomerInfo = z.infer<typeof CustomerInfoSchema>;
export type PaymentIntentParams = z.infer<typeof PaymentIntentParamsSchema>;
export type ReaderConnectionParams = z.infer<typeof ReaderConnectionSchema>;
export type ConnectionTokenRequest = z.infer<typeof ConnectionTokenRequestSchema>;
export type Customer = z.infer<typeof CustomerSchema>;