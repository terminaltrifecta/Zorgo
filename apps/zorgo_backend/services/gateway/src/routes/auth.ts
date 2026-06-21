import { createHash } from "node:crypto";
import { Hono } from "hono";
import { createClient } from "@supabase/supabase-js";
import { SignJWT, jwtVerify } from "jose";

function getSupabase() {
	return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

function getJwtSecret() {
	return new TextEncoder().encode(process.env.GATEWAY_JWT_SECRET!);
}

export const authRoutes = new Hono();

authRoutes.post("/site-token", async (c) => {
	const secret = c.req.header("x-zorgo-site-secret");
	if (!secret) return c.json({ error: "Missing X-Zorgo-Site-Secret" }, 401);

	const secretHash = createHash("sha256").update(secret).digest("hex");
	const supabase = getSupabase();

	const { data, error } = await supabase
		.from("site_secrets")
		.select("franchise_id, allowed_domains")
		.eq("secret_hash", secretHash)
		.maybeSingle();

	if (error || !data) return c.json({ error: "Invalid site secret" }, 401);

	if (data.allowed_domains.length > 0) {
		const origin = c.req.header("origin");
		if (!origin) return c.json({ error: "Origin header required" }, 403);
		try {
			const hostname = new URL(origin).hostname;
			const allowed = (data.allowed_domains as string[]).some((d) =>
				d.startsWith("*.") ? hostname.endsWith(d.slice(1)) : hostname === d,
			);
			if (!allowed) return c.json({ error: "Domain not allowed" }, 403);
		} catch {
			return c.json({ error: "Invalid origin" }, 403);
		}
	}

	const { data: locations } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", data.franchise_id);

	const locationIds = (locations ?? []).map((l: { location_id: number }) => l.location_id);

	const token = await new SignJWT({
		type: "site",
		franchise_id: data.franchise_id,
		location_ids: locationIds,
	})
		.setProtectedHeader({ alg: "HS256" })
		.setIssuer("zorgo-gateway")
		.setExpirationTime("4h")
		.sign(getJwtSecret());

	return c.json({ token });
});

authRoutes.post("/device-token", async (c) => {
	let body: { androidId?: string; deviceSecret?: string };
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { androidId, deviceSecret } = body;
	if (!androidId || !deviceSecret) {
		return c.json({ error: "androidId and deviceSecret required" }, 400);
	}

	const secretHash = createHash("sha256").update(deviceSecret).digest("hex");
	const supabase = getSupabase();

	const { data: device, error } = await supabase
		.from("devices")
		.select("device_id, location_id, app_source, auth_secret_hash, active")
		.eq("android_id", androidId)
		.maybeSingle();

	if (error || !device || !device.active) {
		return c.json({ error: "Device not registered or inactive" }, 403);
	}

	if (!device.auth_secret_hash || device.auth_secret_hash !== secretHash) {
		return c.json({ error: "Invalid device secret" }, 403);
	}

	const { data: location } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", device.location_id)
		.maybeSingle();

	if (!location) return c.json({ error: "Device location not found" }, 403);

	const { data: deviceLocations } = await supabase
		.from("device_locations")
		.select("location_id")
		.eq("device_id", device.device_id);

	const locationIds: number[] = (deviceLocations ?? []).map(
		(dl: { location_id: number }) => dl.location_id,
	);
	if (!locationIds.includes(device.location_id)) {
		locationIds.push(device.location_id);
	}

	await supabase
		.from("device_activation_requests")
		.update({ status: "claimed" })
		.eq("android_id", androidId)
		.eq("status", "approved");

	const secret = getJwtSecret();
	const platform = device.app_source ?? "unknown";

	const [token, refreshToken] = await Promise.all([
		new SignJWT({ type: "device", device_id: device.device_id, franchise_id: location.franchise_id, location_id: device.location_id, location_ids: locationIds, platform })
			.setProtectedHeader({ alg: "HS256" }).setIssuer("zorgo-gateway").setExpirationTime("8h").sign(secret),
		new SignJWT({ type: "device-refresh", device_id: device.device_id, platform })
			.setProtectedHeader({ alg: "HS256" }).setIssuer("zorgo-gateway").setExpirationTime("30d").sign(secret),
	]);

	return c.json({ token, refreshToken, deviceId: device.device_id, locationId: device.location_id });
});

authRoutes.post("/refresh-device-token", async (c) => {
	let body: { refreshToken?: string };
	try { body = await c.req.json(); } catch { return c.json({ error: "Invalid JSON" }, 400); }
	if (!body.refreshToken) return c.json({ error: "refreshToken required" }, 400);

	const secret = getJwtSecret();
	let payload: Record<string, unknown>;
	try {
		({ payload } = await jwtVerify(body.refreshToken, secret, { issuer: "zorgo-gateway" }));
	} catch {
		return c.json({ error: "Invalid or expired refresh token" }, 401);
	}
	if (payload.type !== "device-refresh") return c.json({ error: "Invalid token type" }, 401);

	const supabase = getSupabase();
	const { data: device } = await supabase
		.from("devices")
		.select("device_id, location_id, app_source, active")
		.eq("device_id", payload.device_id)
		.maybeSingle();

	if (!device?.active) return c.json({ error: "Device inactive" }, 403);

	const [{ data: location }, { data: deviceLocations }] = await Promise.all([
		supabase.from("locations").select("franchise_id").eq("location_id", device.location_id).maybeSingle(),
		supabase.from("device_locations").select("location_id").eq("device_id", device.device_id),
	]);

	if (!location) return c.json({ error: "Device location not found" }, 403);

	const locationIds: number[] = (deviceLocations ?? []).map((dl: { location_id: number }) => dl.location_id);
	if (!locationIds.includes(device.location_id)) locationIds.push(device.location_id);

	const platform = (payload.platform as string | undefined) ?? device.app_source ?? "unknown";
	const [token, refreshToken] = await Promise.all([
		new SignJWT({ type: "device", device_id: device.device_id, franchise_id: location.franchise_id, location_id: device.location_id, location_ids: locationIds, platform })
			.setProtectedHeader({ alg: "HS256" }).setIssuer("zorgo-gateway").setExpirationTime("8h").sign(secret),
		new SignJWT({ type: "device-refresh", device_id: device.device_id, platform })
			.setProtectedHeader({ alg: "HS256" }).setIssuer("zorgo-gateway").setExpirationTime("30d").sign(secret),
	]);

	return c.json({ token, refreshToken });
});
