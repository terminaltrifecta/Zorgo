// Read/write helpers for `device_settings.settings` JSONB.
//
// DB shape (one row per device):
//   { kitchen_display?: { printing: { autoPrint: false } }, pos?: {...}, kiosk?: {...} }
//
// Each platform branch stores a *sparse diff* — only values that differ from that
// platform's zod defaults. On read we merge the branch back via `.parse()` so callers
// always get a full settings object. Defaults are never written.

import deepEqual from "fast-deep-equal";
import {
	deviceSettingsDocumentSchema,
	kdsDeviceSettingsSchema,
	kioskDeviceSettingsSchema,
	posDeviceSettingsSchema,
	type DeviceSettingsByPlatform,
	type DeviceSettingsDocument,
	type DeviceSettingsPlatform,
	type KdsDeviceSettings,
} from "../schemas/deviceSettingsSchemas";
import { Platforms } from "../interfaces";
import { SupabaseClient } from "@supabase/supabase-js";

const schemas = {
	kitchen_display: kdsDeviceSettingsSchema,
	pos: posDeviceSettingsSchema,
	kiosk: kioskDeviceSettingsSchema,
} as const;


export function fetchDefaultSettingsByPlatform(platform: Platforms) {


	switch (platform) {
		case Platforms.KitchenDisplay: {
			return kdsDeviceSettingsSchema.parse({});
		}
		case Platforms.Pos: {
			return posDeviceSettingsSchema.parse({});
		}
		case Platforms.Kiosk: {
			return kioskDeviceSettingsSchema.parse({});
		}
	}
}

export async function fetchSettingsByDeviceId(deviceId: number, supabase: SupabaseClient) {

	console.log("fetching settings by device id", deviceId);

	const { data, error } = await supabase
	.from("device_settings")
	.select("*")
	.eq("device_id", deviceId)
	.single();

	console.log("settings data", data);
	console.log("settings error", error);

	if (error) throw error;

	return data;
}


/** Postgres JSONB may contain null; zod treats undefined as "missing" for `.default()`. */
/*
function coalesceNulls(value: unknown): unknown {
	if (value === null) return undefined;
	if (Array.isArray(value)) return value.map(coalesceNulls);
	if (value && typeof value === "object") {
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, coalesceNulls(v)]));
	}
	return value;
}

*/

/**
 * Compare `current` to `defaults` and return only what differs.
 * Returns `undefined` when equal — caller omits that key from the stored diff.
 * Recurses into plain objects (e.g. only `{ autoPrint: false }` under `printing`).
 */
function diffFromDefaults(current: unknown, defaults: unknown): unknown {
	if (deepEqual(current ?? {}, defaults ?? {})) return undefined;

	const isPlainObject = (v: unknown) => v && typeof v === "object" && !Array.isArray(v);
	if (isPlainObject(current) && isPlainObject(defaults)) {
		const out: Record<string, unknown> = {};
		for (const key of Object.keys(defaults as object)) {
			const nested = diffFromDefaults(
				(current as Record<string, unknown>)[key],
				(defaults as Record<string, unknown>)[key],
			);
			if (nested !== undefined) out[key] = nested;
		}
		return Object.keys(out).length ? out : undefined;
	}

	return current;
}

/** Validate and parse the full multi-platform document from the DB row. */
export function readStoredDocument(raw: unknown): DeviceSettingsDocument {
	return deviceSettingsDocumentSchema.parse(coalesceNulls(raw ?? {}));
}

/** Merge a sparse platform branch with zod defaults → full in-memory settings. */
export function resolvePlatformSettings<P extends DeviceSettingsPlatform>(
	platform: P,
	sparseBranch?: unknown,
): DeviceSettingsByPlatform[P] {
	return schemas[platform].parse(coalesceNulls(sparseBranch ?? {})) as DeviceSettingsByPlatform[P];
}

/** Apply a partial UI update and re-validate through the platform schema. */
export function applyPlatformPatch<P extends DeviceSettingsPlatform>(
	platform: P,
	current: DeviceSettingsByPlatform[P],
	patch: Partial<DeviceSettingsByPlatform[P]>,
): DeviceSettingsByPlatform[P] {
	// KDS has nested `printing`; shallow spread would replace the whole object.
	if (platform !== "kitchen_display") {
		return schemas[platform].parse({ ...current, ...patch }) as DeviceSettingsByPlatform[P];
	}
	const cur = current as KdsDeviceSettings;
	const next = patch as Partial<KdsDeviceSettings>;
	const merged: Record<string, unknown> = {
		...cur,
		...next,
		printing: { ...cur.printing, ...next.printing },
		sounds: { ...cur.sounds, ...next.sounds },
		display: { ...cur.display, ...next.display },
	};
	if ("categoryFilter" in next) {
		if (next.categoryFilter === undefined) delete merged.categoryFilter;
		else merged.categoryFilter = next.categoryFilter;
	}
	return kdsDeviceSettingsSchema.parse(merged) as DeviceSettingsByPlatform[P];
}

/**
 * Build the JSONB payload for upsert: update one platform branch, strip defaults,
 * remove the branch key entirely when everything matches defaults.
 */
export function buildStoredDocument(
	document: DeviceSettingsDocument,
	platform: DeviceSettingsPlatform,
	settings: DeviceSettingsByPlatform[typeof platform],
): Record<string, unknown> {
	const defaults = schemas[platform].parse({}) as Record<string, unknown>;
	const branch: Record<string, unknown> = {};

	for (const [key, value] of Object.entries(settings as Record<string, unknown>)) {
		const diff = diffFromDefaults(value, defaults[key]);
		if (diff !== undefined) branch[key] = diff;
	}

	const next = { ...document };
	if (Object.keys(branch).length === 0) delete next[platform];
	else next[platform] = branch;

	return Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined));
}

/** Turn Zod / API validation payloads into a short user-facing sentence. */
export function formatValidationError(error: unknown): string {
	if (error && typeof error === "object" && "issues" in error) {
		const issues = (error as ZodError).issues;
		if (issues.length > 0) {
			return issues.map((issue) => issue.message).join(" ");
		}
	}

	if (typeof error === "string") {
		try {
			const parsed = JSON.parse(error) as unknown;
			if (Array.isArray(parsed)) {
				const messages = parsed
					.map((item) =>
						item && typeof item === "object" && "message" in item
							? String((item as { message: unknown }).message)
							: null,
					)
					.filter(Boolean);
				if (messages.length > 0) return messages.join(" ");
			}
		} catch {
			// not JSON — use raw string below
		}
		return error;
	}

	if (error instanceof Error) {
		try {
			const parsed = JSON.parse(error.message) as unknown;
			if (Array.isArray(parsed)) {
				const messages = parsed
					.map((item) =>
						item && typeof item === "object" && "message" in item
							? String((item as { message: unknown }).message)
							: null,
					)
					.filter(Boolean);
				if (messages.length > 0) return messages.join(" ");
			}
		} catch {
			// fall through
		}
		return error.message;
	}

	return "Invalid settings";
}
