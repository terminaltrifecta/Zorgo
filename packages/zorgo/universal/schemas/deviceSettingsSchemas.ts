import { z } from "zod";
import type { Platforms, deviceSettingsJson, JsonValue } from "../interfaces";

const categoryFilterSchema = z
	.union([
		z.object({
			includeCategoryIds: z.array(z.number()).default([]),
			excludeCategoryIds: z.array(z.number()).default([]),
		}),
		z.object({
			mode: z.enum(["include", "exclude"]),
			categoryIds: z.array(z.number()),
		}),
	])
	.transform((value) => {
		if ("includeCategoryIds" in value) {
			return {
				includeCategoryIds: value.includeCategoryIds,
				excludeCategoryIds: value.excludeCategoryIds,
			};
		}
		return {
			includeCategoryIds: value.mode === "include" ? value.categoryIds : [],
			excludeCategoryIds: value.mode === "exclude" ? value.categoryIds : [],
		};
	})
	.optional();

/** Sparse JSONB branches only — omit keys at default; never persist `null`. */
export const kdsDeviceSettingsSchema = z.object({
	sounds: z
		.object({
			orderChimeEnabled: z.boolean().default(true),
			changeMadeChimeEnabled: z.boolean().default(true),
			volume: z.number().int().min(0).max(100).default(80),
		})
		.prefault({}),
	display: z
		.object({
			twoRowLayout: z.boolean().default(false),
		})
		.prefault({}),
	categoryFilter: categoryFilterSchema,
});
export type KdsDeviceSettings = z.infer<typeof kdsDeviceSettingsSchema>;

export const posDeviceSettingsSchema = z.object({}).prefault({});
export type PosDeviceSettings = z.infer<typeof posDeviceSettingsSchema>;

export const kioskDeviceSettingsSchema = z.object({}).prefault({});
export type KioskDeviceSettings = z.infer<typeof kioskDeviceSettingsSchema>;

/** Per-platform settings keyed by {@link Platforms}. */
export type DeviceSettingsByPlatform = {
	[K in Platforms]: K extends Platforms.KitchenDisplay
		? KdsDeviceSettings
		: K extends "pos"
			? PosDeviceSettings
			: KioskDeviceSettings;
};

const jsonValueSchema: z.ZodType<JsonValue> = z.json();

export const deviceSettingsSchema: z.ZodType<deviceSettingsJson> = z.object({
	kitchen_display: jsonValueSchema.optional(),
	pos: jsonValueSchema.optional(),
	kiosk: jsonValueSchema.optional(),
});
