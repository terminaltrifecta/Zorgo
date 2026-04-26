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

const credentialsSchema = z.object({
	androidId: z.string().min(1),
	deviceSecret: z.string().min(1),
});

type ActivationStatus = (typeof activationStatuses)[number];

function getDeviceAuthSecret(): string {
	const secret = process.env.DEVICE_AUTH_SECRET;
	if (!secret) {
		throw new Error("DEVICE_AUTH_SECRET must be configured");
	}
	return secret;
}

function hashDeviceSecret(deviceSecret: string): string {
	return crypto.createHash("sha256").update(deviceSecret).digest("hex");
}

function deriveDeviceCredentials(deviceId: number) {
	const password = crypto
		.createHmac("sha256", getDeviceAuthSecret())
		.update(`device:${deviceId}`)
		.digest("hex");

	return {
		email: `device-${deviceId}@zorgotech.internal`,
		password,
	};
}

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

async function findAuthUserIdByEmail(email: string): Promise<string | null> {
	let page = 1;
	const perPage = 200;

	while (true) {
		const { data, error } = await supabase.auth.admin.listUsers({
			page,
			perPage,
		});

		if (error) {
			throw new Error(`Failed to query auth user by email: ${error.message}`);
		}

		const users = data.users ?? [];
		const matchingUser = users.find((user) => user.email === email);
		if (matchingUser) {
			return matchingUser.id;
		}

		if (users.length < perPage) {
			return null;
		}

		page += 1;
	}
}

async function ensureDeviceAuthUser(input: {
	deviceId: number;
	locationId: number;
	androidId: string;
	appSource: string;
	authUserId?: string | null;
}) {
	const { email, password } = deriveDeviceCredentials(input.deviceId);
	const userMetadata = {
		device_id: input.deviceId,
		location_id: input.locationId,
		android_id: input.androidId,
		app_source: input.appSource,
	};

	let authUserId = input.authUserId ?? (await findAuthUserIdByEmail(email));

	if (authUserId) {
		const { data, error } = await supabase.auth.admin.updateUserById(authUserId, {
			email,
			password,
			user_metadata: userMetadata,
			email_confirm: true,
		});

		if (error || !data.user) {
			throw new Error(error?.message ?? "Failed to update device auth user");
		}

		return { authUserId: data.user.id, email, password };
	}

	const { data, error } = await supabase.auth.admin.createUser({
		email,
		password,
		email_confirm: true,
		user_metadata: userMetadata,
	});

	if (error || !data.user) {
		throw new Error(error?.message ?? "Failed to create device auth user");
	}

	return { authUserId: data.user.id, email, password };
}

async function ensureDevicePermission(input: {
	userId: string;
	franchiseId: number;
	locationId: number;
}) {
	const { data: existingPermission, error: permissionLookupError } = await supabase
		.from("permissions")
		.select("id")
		.eq("user_id", input.userId)
		.eq("franchise_id", input.franchiseId)
		.eq("location_id", input.locationId)
		.maybeSingle();

	if (permissionLookupError) {
		throw new Error(`Failed to verify device permissions: ${permissionLookupError.message}`);
	}

	if (existingPermission) {
		return;
	}

	const { error: permissionInsertError } = await supabase
		.from("permissions")
		.insert({
			user_id: input.userId,
			franchise_id: input.franchiseId,
			location_id: input.locationId,
			role: "device",
		});

	if (permissionInsertError) {
		throw new Error(`Failed to create device permission: ${permissionInsertError.message}`);
	}
}

router.post("/activate/request", async (req, res) => {
	try {
		const body = requestActivationSchema.parse(req.body);
		const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
		let lastErrorMessage: string | null = null;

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
		console.log("[device-auth] activate/approve payload", req.body);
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

		const devicePayload = {
			android_id: activation.android_id,
			location_id: body.locationId,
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

		const authUser = await ensureDeviceAuthUser({
			deviceId: device.device_id,
			locationId: body.locationId,
			androidId: activation.android_id,
			appSource: activation.app_source,
			authUserId: device.auth_user_id ?? null,
		});

		const { data: location, error: locationError } = await supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", body.locationId)
			.maybeSingle();

		if (locationError || !location) {
			throw new Error(locationError?.message ?? "Failed to resolve location franchise");
		}

		await ensureDevicePermission({
			userId: authUser.authUserId,
			franchiseId: location.franchise_id,
			locationId: body.locationId,
		});

		const { error: deviceLinkError } = await supabase
			.from("devices")
			.update({
				auth_user_id: authUser.authUserId,
				auth_secret_hash: activation.device_secret_hash,
				app_source: activation.app_source,
			})
			.eq("device_id", device.device_id);

		if (deviceLinkError) {
			throw new Error(deviceLinkError.message);
		}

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

		return res.json({
			ok: true,
			deviceId: device.device_id,
			locationId: body.locationId,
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

router.post("/credentials", async (req, res) => {
	try {
		const body = credentialsSchema.parse(req.body);
		const { data: device, error } = await supabase
			.from("devices")
			.select("*")
			.eq("android_id", body.androidId)
			.eq("active", true)
			.maybeSingle();

		if (error || !device) {
			return res.status(403).json({ error: "Device not registered or inactive" });
		}

		const providedHash = hashDeviceSecret(body.deviceSecret);
		if (!device.auth_secret_hash || device.auth_secret_hash !== providedHash) {
			return res.status(403).json({ error: "Invalid device secret" });
		}

		const authUser = await ensureDeviceAuthUser({
			deviceId: device.device_id,
			locationId: device.location_id,
			androidId: body.androidId,
			appSource: device.app_source ?? "unknown",
			authUserId: device.auth_user_id ?? null,
		});

		const { data: location, error: locationError } = await supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", device.location_id)
			.maybeSingle();

		if (locationError || !location) {
			throw new Error(locationError?.message ?? "Failed to resolve location franchise");
		}

		await ensureDevicePermission({
			userId: authUser.authUserId,
			franchiseId: location.franchise_id,
			locationId: device.location_id,
		});

		await supabase
			.from("device_activation_requests")
			.update({ status: "claimed" })
			.eq("android_id", body.androidId)
			.eq("status", "approved");

		return res.json({
			email: authUser.email,
			password: authUser.password,
			deviceId: device.device_id,
			locationId: device.location_id,
		});
	} catch (error) {
		return res.status(400).json({
			error: error instanceof Error ? error.message : "Failed to fetch device credentials",
		});
	}
});

export default router;
