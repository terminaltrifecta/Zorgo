import { z, type ZodError } from "zod";

export const deviceSettingsPlatformSchema = z.enum([
	"kiosk",
	"pos",
	"kitchen_display",
]);
export type DeviceSettingsPlatform = z.infer<typeof deviceSettingsPlatformSchema>;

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

export type DeviceSettingsByPlatform = {
	kitchen_display: KdsDeviceSettings;
	pos: PosDeviceSettings;
	kiosk: KioskDeviceSettings;
};

export const deviceSettingsDocumentSchema = z.object({
	kitchen_display: z.unknown().optional(),
	pos: z.unknown().optional(),
	kiosk: z.unknown().optional(),
});
export type DeviceSettingsDocument = z.infer<typeof deviceSettingsDocumentSchema>;
