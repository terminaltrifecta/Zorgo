import { z } from "zod";

export const deviceSettingsPlatformSchema = z.enum([
	"kiosk",
	"pos",
	"kitchen_display",
]);
export type DeviceSettingsPlatform = z.infer<typeof deviceSettingsPlatformSchema>;

export const kdsDeviceSettingsSchema = z.object({
	printing: z
		.object({
			autoPrint: z.boolean().default(true),
			printSize: z.number().int().min(8).max(24).default(12),
			printerIndex: z.number().int().min(0).default(0),
		})
		.prefault({}),
	categoryFilter: z
		.object({
			mode: z.enum(["include", "exclude"]),
			categoryIds: z.array(z.number()),
		})
		.optional(),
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
