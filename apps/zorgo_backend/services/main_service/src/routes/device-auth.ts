import crypto from "crypto";
import express from "express";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { authMiddleware } from "../middleware/auth";

const router = express.Router();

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

	if (error || !data) {
		throw new Error(`No device_type found for ${appSource}`);
	}

	return data.device_type_id;
}

async function ensureDeviceLocation(deviceId: number, locationId: number) {
	const { error } = await supabase
		.from("device_locations")
		.upsert({ device_id: deviceId, location_id: locationId }, { onConflict: "device_id,location_id", ignoreDuplicates: true });

	if (error) {
		throw new Error(`Failed to upsert device location: ${error.message}`);
	}
}

async function seedDeviceSettings(deviceId: number) {
	const { error } = await supabase.from("device_settings").upsert(
		{ device_id: deviceId, settings: {} },
		{ onConflict: "device_id", ignoreDuplicates: true },
	);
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

	if (input.excludeRequestId) {
		query = query.neq("request_id", input.excludeRequestId);
	}

	const { error } = await query;
	if (error) {
		throw new Error(`Failed to clear stale activation requests: ${error.message}`);
	}
}

async function getLocationFranchiseId(locationId: number): Promise<number> {
	const { data: location, error } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.maybeSingle();

	if (error || !location) {
		throw new Error(error?.message ?? "Failed to resolve location franchise");
	}

	return location.franchise_id;
}

async function listManagedDevices(locationIds: number[]) {
	if (locationIds.length === 0) {
		return [];
	}

	// Get device_ids visible from any of the caller's locations
	const { data: visibleLinks, error: linksError } = await supabase
		.from("device_locations")
		.select("device_id")
		.in("location_id", locationIds);

	if (linksError) {
		throw new Error(`Failed to load device locations: ${linksError.message}`);
	}

	const deviceIds = [...new Set((visibleLinks ?? []).map((r) => r.device_id))];
	if (deviceIds.length === 0) return [];

	const { data: devices, error: devicesError } = await supabase
		.from("devices")
		.select("device_id, device_name, active, android_id, last_seen, location_id, app_source")
		.in("device_id", deviceIds)
		.eq("active", true);

	if (devicesError) {
		throw new Error(`Failed to load devices: ${devicesError.message}`);
	}

	// Get all authorized locations for each device
	const { data: allLinks, error: allLinksError } = await supabase
		.from("device_locations")
		.select("device_id, location_id")
		.in("device_id", deviceIds);

	if (allLinksError) {
		throw new Error(`Failed to load device access: ${allLinksError.message}`);
	}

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

	if (locationsError) {
		throw new Error(`Failed to load location details: ${locationsError.message}`);
	}

	const locationMap = new Map(
		(locations ?? []).map((loc) => [loc.location_id, loc]),
	);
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

router.post("/activate/request", async (req, res) => {
	try {
		const body = requestActivationSchema.parse(req.body);
		const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
		let lastErrorMessage: string | null = null;

		await rejectPendingActivationRequests({
			androidId: body.androidId,
			appSource: body.appSource,
		});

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
				return res.json({
					requestId: data.request_id,
					activationCode,
					expiresAt,
				});
			}

			lastErrorMessage =
				error?.message ??
				error?.details ??
				error?.hint ??
				"Unknown activation insert failure";
			console.error("[device-auth] activate/request insert failed", {
				attempt: attempt + 1,
				activationCode,
				androidId: body.androidId,
				appSource: body.appSource,
				error,
			});
		}

		return res.status(500).json({
			error: lastErrorMessage ?? "Failed to allocate activation code",
		});
	} catch (error) {
		console.error("[device-auth] activate/request failed", error);
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Invalid activation request",
		});
	}
});

router.post("/activate/approve", authMiddleware, async (req, res) => {
	try {
		const body = approveActivationSchema.parse(req.body);
		const auth = (req as any).auth as { userId?: string; locationIds: number[] };

		if (!auth.locationIds.includes(body.locationId)) {
			return res.status(403).json({ error: "Not authorized for this location" });
		}

		const activationLookup =
			body.requestId
				? supabase
						.from("device_activation_requests")
						.select("*")
						.eq("request_id", body.requestId)
						.maybeSingle()
				: supabase
						.from("device_activation_requests")
						.select("*")
						.eq("activation_code", body.activationCode!.trim().toUpperCase())
						.maybeSingle();

		const { data: activation, error: activationError } = await activationLookup;

		if (activationError || !activation) {
			return res.status(404).json({ error: "Activation request not found" });
		}

		if (activation.status !== "pending") {
			return res.status(409).json({ error: `Activation already ${activation.status}` });
		}

		if (new Date(activation.expires_at).getTime() < Date.now()) {
			return res.status(410).json({ error: "Activation request expired" });
		}

		const deviceTypeId = await findDeviceTypeId(activation.app_source);
		const { data: existingDevice, error: existingDeviceError } = await supabase
			.from("devices")
			.select("*")
			.eq("android_id", activation.android_id)
			.maybeSingle();

		if (existingDeviceError) {
			throw new Error(existingDeviceError.message);
		}

		const homeLocationId = resolveDeviceHomeLocationId({
			existingDevice,
			approvedLocationId: body.locationId,
		});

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
			? supabase
					.from("devices")
					.update(devicePayload)
					.eq("device_id", existingDevice.device_id)
					.select("*")
					.single()
			: supabase.from("devices").insert(devicePayload).select("*").single();

		const { data: device, error: deviceError } = await deviceWrite;
		if (deviceError || !device) {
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
				approved_by_user_id: auth.userId ?? null,
			})
			.eq("request_id", activation.request_id);

		if (activationUpdateError) {
			throw new Error(activationUpdateError.message);
		}

		await rejectPendingActivationRequests({
			androidId: activation.android_id,
			appSource: activation.app_source,
			excludeRequestId: activation.request_id,
		});

		return res.json({
			ok: true,
			deviceId: device.device_id,
			locationId: body.locationId,
			homeLocationId,
		});
	} catch (error) {
		console.error("[device-auth] activate/approve failed", error);
		if (error instanceof z.ZodError) {
			return res.status(400).json({ error: error.issues });
		}
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Failed to approve activation",
		});
	}
});

router.get("/activate/status/:requestId", async (req, res) => {
	try {
		const requestId = z.string().uuid().parse(req.params.requestId);
		const { data, error } = await supabase
			.from("device_activation_requests")
			.select("status")
			.eq("request_id", requestId)
			.maybeSingle();

		if (error || !data) {
			return res.status(404).json({ error: "Activation request not found" });
		}

		return res.json({ status: data.status as ActivationStatus });
	} catch (error) {
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Invalid activation request id",
		});
	}
});

router.get("/devices", authMiddleware, async (req, res) => {
	try {
		const auth = (req as any).auth as { locationIds: number[] };
		const devices = await listManagedDevices(auth.locationIds);
		return res.json({ devices });
	} catch (error) {
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Failed to list devices",
		});
	}
});

router.post("/devices/:deviceId/access", authMiddleware, async (req, res) => {
	try {
		const deviceId = z.coerce.number().int().positive().parse(req.params.deviceId);
		const body = updateDeviceAccessSchema.parse(req.body);
		const auth = (req as any).auth as { locationIds: number[] };

		if (!auth.locationIds.includes(body.locationId)) {
			return res.status(403).json({ error: "Not authorized for this location" });
		}

		const { data: device, error: deviceError } = await supabase
			.from("devices")
			.select("device_id")
			.eq("device_id", deviceId)
			.eq("active", true)
			.maybeSingle();

		if (deviceError || !device) {
			return res.status(404).json({ error: "Device not found" });
		}

		await ensureDeviceLocation(deviceId, body.locationId);

		return res.json({ ok: true });
	} catch (error) {
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Failed to grant device access",
		});
	}
});

async function deleteManagedDevice(input: {
	deviceId: number;
	locationIds: number[];
}) {
	const visibleDevices = await listManagedDevices(input.locationIds);
	if (!visibleDevices.some((device) => device.deviceId === input.deviceId)) {
		throw new Error("Device not found");
	}

	const { data: device, error: deviceError } = await supabase
		.from("devices")
		.select("device_id, android_id, app_source")
		.eq("device_id", input.deviceId)
		.maybeSingle();

	if (deviceError || !device) {
		throw new Error("Device not found");
	}

	if (device.android_id && device.app_source) {
		await rejectPendingActivationRequests({
			androidId: device.android_id,
			appSource: device.app_source,
		});
	}

	const { data: deletedDevice, error: deleteError } = await supabase
		.from("devices")
		.delete()
		.eq("device_id", device.device_id)
		.select("device_id")
		.maybeSingle();

	if (deleteError || !deletedDevice) {
		throw new Error(deleteError?.message ?? "Failed to delete device");
	}

	// device_locations and device_settings cascade on device delete via FK
}

router.delete("/devices/:deviceId", authMiddleware, async (req, res) => {
	try {
		const deviceId = z.coerce.number().int().positive().parse(req.params.deviceId);
		const auth = (req as any).auth as { locationIds: number[] };

		await deleteManagedDevice({ deviceId, locationIds: auth.locationIds });

		return res.json({ ok: true });
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "Failed to delete device";

		if (message === "Device not found") {
			return res.status(404).json({ error: message });
		}

		return res.status(400).json({ error: message });
	}
});

router.delete("/devices/:deviceId/access/:locationId", authMiddleware, async (req, res) => {
	try {
		const deviceId = z.coerce.number().int().positive().parse(req.params.deviceId);
		const locationId = z.coerce.number().int().positive().parse(req.params.locationId);
		const auth = (req as any).auth as { locationIds: number[] };

		if (!auth.locationIds.includes(locationId)) {
			return res.status(403).json({ error: "Not authorized for this location" });
		}

		const { data: device, error: deviceError } = await supabase
			.from("devices")
			.select("device_id, location_id")
			.eq("device_id", deviceId)
			.eq("active", true)
			.maybeSingle();

		if (deviceError || !device) {
			return res.status(404).json({ error: "Device not found" });
		}

		if (device.location_id === locationId) {
			return res.status(409).json({ error: "Cannot remove the device home location" });
		}

		const { error: deleteError } = await supabase
			.from("device_locations")
			.delete()
			.eq("device_id", deviceId)
			.eq("location_id", locationId);

		if (deleteError) {
			throw new Error(deleteError.message);
		}

		return res.json({ ok: true });
	} catch (error) {
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Failed to revoke device access",
		});
	}
});

export default router;
