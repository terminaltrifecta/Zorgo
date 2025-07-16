import { z } from 'zod';

// Menu variant schema
export const MenuVariantSchema = z.object({
  item_id: z.number(),
  base_item_id: z.number(),
  name: z.string(),
  price: z.number().min(0),
  status_id: z.number(),
  image: z.array(z.string()).optional().default([]),
});

// Menu item schema
export const MenuItemSchema = z.object({
  base_item_id: z.number(),
  franchise_id: z.number(),
  name: z.string().min(1, "Item name is required"),
  category_id: z.number(),
  status_id: z.number(),
  variants: z.array(MenuVariantSchema).min(1, "At least one variant is required"),
  rules: z.array(z.any()).default([]), // Flexible for rules structure
});

// Category schema
export const CategorySchema = z.object({
  category_id: z.number(),
  name: z.string().min(1, "Category name is required"),
  franchise_id: z.number().optional(),
  status_id: z.number().optional(),
});

// Component schema
export const ComponentSchema = z.object({
  component_id: z.number(),
  name: z.string(),
  price: z.number().min(0),
  category: z.string().optional(),
  franchise_id: z.number().optional(),
});

// ML recommendation schema
export const MLRecommendationSchema = z.object({
  item_id: z.number(),
  name: z.string(),
  price: z.number(),
  image_url: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

// Type exports
export type MenuVariant = z.infer<typeof MenuVariantSchema>;
export type MenuItem = z.infer<typeof MenuItemSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type Component = z.infer<typeof ComponentSchema>;
export type MLRecommendation = z.infer<typeof MLRecommendationSchema>;