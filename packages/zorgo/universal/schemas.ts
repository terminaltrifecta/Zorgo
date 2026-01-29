import { z } from "zod";

export const ReceiptSchema = z.object({
  
  type: z.enum(["kitchen", "customer"]).default("kitchen"), // shown in dropdown

  global: z.object({
    font_family: z.enum(["sans-serif", "serif", "monospace"]).default("sans-serif"),
    base_font_size: z.enum(["small", "medium", "large"]).default("medium"),
    text_alignment: z.enum(["left", "center"]).default("left"),
  }).default({}),

  header: z.object({
    show_logo: z.boolean().default(true), // the logo will be pulled from the database
    show_name_and_date: z.boolean().default(true),
    show_order_number: z.boolean().default(true),
    order_number_style: z.enum(["bold", "normal, small"]).default("bold"), // only visible if show_order_number is true
  }).default({}),

  body: z.object({
    show_modifiers: z.boolean().default(true),
    show_item_notes: z.boolean().default(true),
    show_prices: z.boolean().default(true),
    compact_view: z.boolean().default(true), // if true, selections will be listed on the same line as the rule name in a comma separated list
  }).default({}),

  footer: z.object({
    show_tax_breakdown: z.boolean().default(true),
    custom_message: z.string().max(200).optional().default("")
  }).default({}),
});

// This line extracts the TypeScript interface automatically from the schema
export type ReceiptConfig = z.infer<typeof ReceiptSchema>;