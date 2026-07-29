import crypto from "crypto";
import { Hono } from "hono";
import { z } from "zod";
import { hasAccess } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { log, event } from "../server";
import { api } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";

// deviceRoutes: called by the device itself during enrollment (no user session)
export const deviceRoutes = new Hono();
// managementRoutes: called by the dashboard (requires auth context)
export const managementRoutes = new Hono<AppEnv>();

const activationStatuses = ["pending", "approved", "rejected", "claimed"] as const;

const requestActivationSchema = z.object({
	androidId: z.string().min(1),
	appSource: z.string().min(1),
	deviceName: z.string().trim().min(1).nullish(),
	deviceSecretHash: z.string().min(32),
});

const approveActivationSchema = z
	.object({
		requestId: z.string().uuid().optional(),
		activationCode: z.string().trim().min(1).optional(),
		locationId: z.number().int().positive(),
	})
	.refine((value) => Boolean(value.requestId || value.activationCode), {
		message: "Either requestId or activationCode is required",
		path: ["activationCode"],
	});

const updateDeviceAccessSchema = z.object({
	locationId: z.number().int().positive(),
});

type ActivationStatus = (typeof activationStatuses)[number];

function createActivationCode(): string {
	return crypto.randomBytes(4).toString("hex").toUpperCase();
}

async function findDeviceTypeId(appSource: string): Promise<number> {
	const { data, error } = await supabase
		.from("device_types")
		.select("device_type_id")
		.ilike("device_type_name", appSource)
		.maybeSingle();

	if (error || !data) throw new Error(`No device_type found for ${appSource}`);
	return data.device_type_id;
}

async function ensureDeviceLocation(deviceId: number, locationId: number) {
	const { error } = await supabase
		.from("device_locations")
		.upsert({ device_id: deviceId, location_id: locationId }, { onConflict: "device_id,location_id", ignoreDuplicates: true });

	if (error) throw new Error(`Failed to upsert device location: ${error.message}`);
}

async function seedDeviceSettings(deviceId: number) {
	const { error } = await supabase
		.from("device_settings")
		.upsert({ device_id: deviceId, settings: {} }, { onConflict: "device_id", ignoreDuplicates: true });
	if (error) throw new Error(error.message);
}

async function rejectPendingActivationRequests(input: {
	androidId: string;
	appSource: string;
	excludeRequestId?: string;
}) {
	let query = supabase
		.from("device_activation_requests")
		.update({ status: "rejected" })
		.eq("android_id", input.androidId)
		.eq("app_source", input.appSource)
		.eq("status", "pending");

	if (input.excludeRequestId) query = query.neq("request_id", input.excludeRequestId);

	const { error } = await query;
	if (error) throw new Error(`Failed to clear stale activation requests: ${error.message}`);
}

async function listManagedDevices(locationIds: number[]) {
	if (locationIds.length === 0) return [];

	const { data: visibleLinks, error: linksError } = await supabase
		.from("device_locations")
		.select("device_id")
		.in("location_id", locationIds);

	if (linksError) throw new Error(`Failed to load device locations: ${linksError.message}`);

	const deviceIds = [...new Set((visibleLinks ?? []).map((r) => r.device_id))];
	if (deviceIds.length === 0) return [];

	const { data: devices, error: devicesError } = await supabase
		.from("devices")
		.select("device_id, device_name, active, android_id, last_seen, location_id, app_source")
		.in("device_id", deviceIds)
		.eq("active", true);

	if (devicesError) throw new Error(`Failed to load devices: ${devicesError.message}`);

	const { data: allLinks, error: allLinksError } = await supabase
		.from("device_locations")
		.select("device_id, location_id")
		.in("device_id", deviceIds);

	if (allLinksError) throw new Error(`Failed to load device access: ${allLinksError.message}`);

	const accessibleLocationIds = [
		...new Set([
			...(devices ?? []).map((d) => d.location_id),
			...(allLinks ?? []).map((l) => l.location_id),
		]),
	];

	const { data: locations, error: locationsError } = await supabase
		.from("locations")
		.select("location_id, franchise_id, name")
		.in("location_id", accessibleLocationIds);

	if (locationsError) throw new Error(`Failed to load location details: ${locationsError.message}`);

	const locationMap = new Map((locations ?? []).map((loc) => [loc.location_id, loc]));
	const linksByDevice = new Map<number, number[]>();
	for (const link of allLinks ?? []) {
		const existing = linksByDevice.get(link.device_id) ?? [];
		existing.push(link.location_id);
		linksByDevice.set(link.device_id, existing);
	}

	return (devices ?? []).map((device) => {
		const accessLocations = (linksByDevice.get(device.device_id) ?? [])
			.map((id) => locationMap.get(id))
			.filter((loc): loc is NonNullable<typeof loc> => Boolean(loc))
			.sort((a, b) => a.name.localeCompare(b.name));

		const homeLocation = locationMap.get(device.location_id) ?? null;

		return {
			deviceId: device.device_id,
			deviceName: device.device_name,
			active: device.active,
			androidId: device.android_id,
			lastSeen: device.last_seen,
			appSource: device.app_source,
			homeLocation,
			accessLocations,
		};
	});
}

function resolveDeviceHomeLocationId(input: {
	existingDevice?: { location_id: number | null } | null;
	approvedLocationId: number;
}) {
	return input.existingDevice?.location_id ?? input.approvedLocationId;
}

// --- Device routes (no auth) ---

deviceRoutes.post("/activate/request", async (c) => {
	try {
		const body = requestActivationSchema.parse(await c.req.json());
		const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
		let lastErrorMessage: string | null = null;

		await rejectPendingActivationRequests({ androidId: body.androidId, appSource: body.appSource });

		for (let attempt = 0; attempt < 5; attempt += 1) {
			const activationCode = createActivationCode();
			const { data, error } = await supabase
				.from("device_activation_requests")
				.insert({
					activation_code: activationCode,
					android_id: body.androidId,
					app_source: body.appSource,
					device_secret_hash: body.deviceSecretHash,
					device_name: body.deviceName ?? null,
					status: "pending",
					expires_at: expiresAt,
				})
				.select("request_id")
				.single();

			if (!error && data) {
				return c.json({ requestId: data.request_id, activationCode, expiresAt });
			}

			lastErrorMessage = error?.message ?? error?.details ?? "Unknown activation insert failure";
			event.error(api.supabase_failed, { table: "device_activation_requests", op: "insert", code: error?.code ?? "unknown", message: error?.message ?? "Unknown" }, error);
			log.error({ attempt: attempt + 1, activationCode, androidId: body.androidId, error }, "[device-auth] activate/request insert failed");
		}

		return c.json({ error: lastErrorMessage ?? "Failed to allocate activation code" }, 500);
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Invalid activation request" }, 400);
	}
});

deviceRoutes.get("/activate/status/:requestId", async (c) => {
	try {
		const requestId = z.string().uuid().parse(c.req.param("requestId"));
		const { data, error } = await supabase
			.from("device_activation_requests")
			.select("status")
			.eq("request_id", requestId)
			.maybeSingle();

		if (error || !data) {
			event.error(api.supabase_failed, { table: "device_activation_requests", op: "select", code: error?.code ?? "not_found", message: error?.message ?? "Request not found" }, error);
			return c.json({ error: "Activation request not found" }, 404);
		}

		return c.json({ status: data.status as ActivationStatus });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Invalid activation request id" }, 400);
	}
});

// --- Management routes (auth required) ---

managementRoutes.get("/activate/pending", async (c) => {
	try {
		const { data, error } = await supabase
			.from("device_activation_requests")
			.select("request_id, activation_code, device_name, app_source, expires_at")
			.eq("status", "pending")
			.gt("expires_at", new Date().toISOString())
			.order("expires_at", { ascending: true });

		if (error) {
			event.error(api.supabase_failed, { table: "device_activation_requests", op: "select", code: error.code ?? "unknown", message: error.message }, error);
			throw new Error(error.message);
		}
		return c.json({ pending: data ?? [] });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to load pending activations" }, 500);
	}
});

managementRoutes.post("/activate/approve", async (c) => {
	try {
		const body = approveActivationSchema.parse(await c.req.json());
		const auth = c.get("auth");
		if (!hasAccess(auth, { locationId: body.locationId })) {
			return c.json({ error: "Not authorized for this location" }, 403);
		}

		const activationLookup = body.requestId
			? supabase.from("device_activation_requests").select("*").eq("request_id", body.requestId).maybeSingle()
			: supabase.from("device_activation_requests").select("*").eq("activation_code", body.activationCode!.trim().toUpperCase()).maybeSingle();

		const { data: activation, error: activationError } = await activationLookup;

		if (activationError || !activation) {
			if (activationError) event.error(api.supabase_failed, { table: "device_activation_requests", op: "select", code: activationError.code ?? "not_found", message: activationError.message }, activationError);
			return c.json({ error: "Activation request not found" }, 404);
		}
		if (activation.status !== "pending") {
			event.error(api.unhandled, { message: `Activation already ${activation.status}`, where: "device-auth:activate/approve:status-check" }, null);
			return c.json({ error: `Activation already ${activation.status}` }, 409);
		}
		if (new Date(activation.expires_at).getTime() < Date.now()) {
			event.error(api.unhandled, { message: "Activation request expired", where: "device-auth:activate/approve:expiry-check" }, null);
			return c.json({ error: "Activation request expired" }, 410);
		}

		const deviceTypeId = await findDeviceTypeId(activation.app_source);
		const { data: existingDevice, error: existingDeviceError } = await supabase
			.from("devices")
			.select("*")
			.eq("android_id", activation.android_id)
			.maybeSingle();

		if (existingDeviceError) {
			event.error(api.supabase_failed, { table: "devices", op: "select", code: existingDeviceError.code ?? "unknown", message: existingDeviceError.message }, existingDeviceError);
			throw new Error(existingDeviceError.message);
		}

		const homeLocationId = resolveDeviceHomeLocationId({ existingDevice, approvedLocationId: body.locationId });

		const devicePayload = {
			android_id: activation.android_id,
			location_id: homeLocationId,
			device_type: deviceTypeId,
			device_name: activation.device_name ?? existingDevice?.device_name ?? null,
			active: true,
			auth_secret_hash: activation.device_secret_hash,
			app_source: activation.app_source,
		};

		const deviceWrite = existingDevice
			? supabase.from("devices").update(devicePayload).eq("device_id", existingDevice.device_id).select("*").single()
			: supabase.from("devices").insert(devicePayload).select("*").single();

		const { data: device, error: deviceError } = await deviceWrite;
		if (deviceError || !device) {
			if (deviceError) event.error(api.supabase_failed, { table: "devices", op: "upsert", code: deviceError.code ?? "unknown", message: deviceError.message }, deviceError);
			throw new Error(deviceError?.message ?? "Failed to upsert device");
		}

		await ensureDeviceLocation(device.device_id, body.locationId);
		await seedDeviceSettings(device.device_id);

		const { error: activationUpdateError } = await supabase
			.from("device_activation_requests")
			.update({
				status: "approved",
				location_id: body.locationId,
				device_id: device.device_id,
				approved_by_user_id: auth?.userId ?? null,
			})
			.eq("request_id", activation.request_id);

		if (activationUpdateError) {
			event.error(api.supabase_failed, { table: "device_activation_requests", op: "update", code: activationUpdateError.code ?? "unknown", message: activationUpdateError.message }, activationUpdateError);
			throw new Error(activationUpdateError.message);
		}

		await rejectPendingActivationRequests({
			androidId: activation.android_id,
			appSource: activation.app_source,
			excludeRequestId: activation.request_id,
		});

		return c.json({ ok: true, deviceId: device.device_id, locationId: body.locationId, homeLocationId });
	} catch (error) {
		if (error instanceof z.ZodError) return c.json({ error: error.issues }, 400);
		return c.json({ error: error instanceof Error ? error.message : "Failed to approve activation" }, 400);
	}
});

managementRoutes.get("/devices", async (c) => {
	try {
		const auth = c.get("auth");
		const devices = await listManagedDevices(auth!.locationIds);
		return c.json({ devices });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to list devices" }, 400);
	}
});

managementRoutes.post("/devices/:deviceId/access", async (c) => {
	try {
		const deviceId = z.coerce.number().int().positive().parse(c.req.param("deviceId"));
		const body = updateDeviceAccessSchema.parse(await c.req.json());
		const auth = c.get("auth");

		if (!hasAccess(auth, { locationId: body.locationId })) {
			return c.json({ error: "Not authorized for this location" }, 403);
		}

		const { data: device, error: deviceError } = await supabase
			.from("devices")
			.select("device_id")
			.eq("device_id", deviceId)
			.eq("active", true)
			.maybeSingle();

		if (deviceError || !device) {
			if (deviceError) event.error(api.supabase_failed, { table: "devices", op: "select", code: deviceError.code ?? "not_found", message: deviceError.message }, deviceError);
			else event.error(api.unhandled, { message: "Device not found or not active", where: "device-auth:devices:access" }, null);
			return c.json({ error: "Device not found" }, 404);
		}

		await ensureDeviceLocation(deviceId, body.locationId);
		return c.json({ ok: true });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to grant device access" }, 400);
	}
});

managementRoutes.delete("/devices/:deviceId", async (c) => {
	try {
		const deviceId = z.coerce.number().int().positive().parse(c.req.param("deviceId"));
		const auth = c.get("auth");

		const visibleDevices = await listManagedDevices(auth!.locationIds);
		if (!visibleDevices.some((d) => d.deviceId === deviceId)) {
			return c.json({ error: "Device not found" }, 404);
		}

		const { data: device, error: deviceError } = await supabase
			.from("devices")
			.select("device_id, android_id, app_source")
			.eq("device_id", deviceId)
			.maybeSingle();

		if (deviceError || !device) {
			if (deviceError) event.error(api.supabase_failed, { table: "devices", op: "select", code: deviceError.code ?? "not_found", message: deviceError.message }, deviceError);
			else event.error(api.unhandled, { message: "Device not found for deletion", where: "device-auth:devices:delete:lookup" }, null);
			return c.json({ error: "Device not found" }, 404);
		}

		if (device.android_id && device.app_source) {
			await rejectPendingActivationRequests({ androidId: device.android_id, appSource: device.app_source });
		}

		const { data: deletedDevice, error: deleteError } = await supabase
			.from("devices")
			.delete()
			.eq("device_id", device.device_id)
			.select("device_id")
			.maybeSingle();

		if (deleteError || !deletedDevice) {
			if (deleteError) event.error(api.supabase_failed, { table: "devices", op: "delete", code: deleteError.code ?? "unknown", message: deleteError.message }, deleteError);
			throw new Error(deleteError?.message ?? "Failed to delete device");
		}

		return c.json({ ok: true });
	} catch (error) {
		const message = error instanceof Error ? error.message : "Failed to delete device";
		return c.json({ error: message }, message === "Device not found" ? 404 : 400);
	}
});

managementRoutes.delete("/devices/:deviceId/access/:locationId", async (c) => {
	try {
		const deviceId = z.coerce.number().int().positive().parse(c.req.param("deviceId"));
		const locationId = z.coerce.number().int().positive().parse(c.req.param("locationId"));
		const auth = c.get("auth");

		if (!hasAccess(auth, { locationId })) {
			return c.json({ error: "Not authorized for this location" }, 403);
		}

		const { data: device, error: deviceError } = await supabase
			.from("devices")
			.select("device_id, location_id")
			.eq("device_id", deviceId)
			.eq("active", true)
			.maybeSingle();

		if (deviceError || !device) {
			if (deviceError) event.error(api.supabase_failed, { table: "devices", op: "select", code: deviceError.code ?? "not_found", message: deviceError.message }, deviceError);
			else event.error(api.unhandled, { message: "Device not found for access revocation", where: "device-auth:devices:access-revoke" }, null);
			return c.json({ error: "Device not found" }, 404);
		}
		if (device.location_id === locationId) {
			event.error(api.unhandled, { message: "Cannot remove device home location", where: "device-auth:devices:access-revoke:home-location" }, null);
			return c.json({ error: "Cannot remove the device home location" }, 409);
		}

		const { error: deleteError } = await supabase
			.from("device_locations")
			.delete()
			.eq("device_id", deviceId)
			.eq("location_id", locationId);

		if (deleteError) {
			event.error(api.supabase_failed, { table: "device_locations", op: "delete", code: deleteError.code ?? "unknown", message: deleteError.message }, deleteError);
			throw new Error(deleteError.message);
		}

		return c.json({ ok: true });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to revoke device access" }, 400);
	}
});
