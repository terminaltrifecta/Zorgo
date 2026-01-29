import { z } from "zod";

export const ReceiptConfigSchema = z.object({
  global: z.object({
    font_family: z.enum(["sans-serif", "serif", "monospace"]).default("sans-serif"),
    base_font_size: z.enum(["small", "medium", "large"]).default("medium"),
    text_alignment: z.enum(["left", "center"]).default("left"),
  }).default({}),

  header: z.object({
    logo_url: z.string().url().optional().or(z.literal("")),
    show_logo: z.boolean().default(true),
    show_order_info: z.boolean().default(true),
    title_style: z.enum(["bold", "normal"]).default("bold"),
  }).default({}),

  body: z.object({
    show_modifiers: z.boolean().default(true),
    show_item_notes: z.boolean().default(true),
    show_prices: z.boolean().default(true),
    compact_view: z.boolean().default(false),
  }).default({}),

  footer: z.object({
    show_tax_breakdown: z.boolean().default(true),
    show_payment_details: z.boolean().default(true),
    custom_message: z.string().max(200).optional().default(""),
    extras: z.object({
      qr_code_url: z.string().url().optional().or(z.literal("")),
      wifi_ssid: z.string().optional().default(""),
      wifi_password: z.string().optional().default(""),
    }).default({}),
  }).default({}),
});

// This line extracts the TypeScript interface automatically from the schema
export type ReceiptConfig = z.infer<typeof ReceiptConfigSchema>;