import { z } from "zod";
import type { AppSource, deviceSettingsJson, JsonValue } from "../interfaces";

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
	printing: z
		.object({
			autoPrint: z.boolean().default(true),
			printSize: z
				.number()
				.int()
				.min(8, "Print size must be at least 8")
				.max(24, "Print size must be 24 or less")
				.default(12),
			printerIndex: z.number().int().min(0).default(0),
		})
		.prefault({}),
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

/** Per-platform settings keyed by {@link AppSource}. */
export type DeviceSettingsByPlatform = {
	[K in AppSource]: K extends "kitchen_display"
		? KdsDeviceSettings
		: K extends "pos"
			? PosDeviceSettings
			: KioskDeviceSettings;
};

const jsonValueSchema: z.ZodType<JsonValue> = z.json();

/** Runtime parse for {@link deviceSettingsJson} (type lives in interfaces). */
export const deviceSettingsSchema: z.ZodType<deviceSettingsJson> = z.object({
	kitchen_display: jsonValueSchema.optional(),
	pos: jsonValueSchema.optional(),
	kiosk: jsonValueSchema.optional(),
});
