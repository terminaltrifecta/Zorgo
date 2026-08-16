import { createHash } from "node:crypto";
import { Hono } from "hono";
import { createClient } from "@supabase/supabase-js";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { resolveAccess } from "@zorgo/universal";

function getSupabase() {
	return createClient(
		process.env.SUPABASE_URL!,
		process.env.SUPABASE_SECRET_KEY!,
	);
}

function getJwtSecret() {
	return new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!);
}

async function signJWT(payload: JWTPayload, expiry: string) {
	return new SignJWT(payload)
		.setProtectedHeader({ alg: "HS256" })
		.setIssuer("zorgo-gateway")
		.setExpirationTime(expiry)
		.sign(getJwtSecret());
}

async function issueDeviceTokenPair(
	supabase: ReturnType<typeof getSupabase>,
	device: {
		device_id: number;
		location_id: number;
		app_source: string | null;
		uuid: string;
	},
	platform: string,
) {
	const [{ data: location }, { data: deviceLocations }] = await Promise.all([
		supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", device.location_id)
			.maybeSingle(),
		supabase
			.from("device_locations")
			.select("location_id")
			.eq("device_id", device.device_id),
	]);

	if (!location)
		throw Object.assign(new Error("Device location not found"), {
			status: 403,
		});

	const locationIds: number[] = (deviceLocations ?? []).map(
		(dl: { location_id: number }) => dl.location_id,
	);
	if (!locationIds.includes(device.location_id))
		locationIds.push(device.location_id);

	const franchiseIds = [location.franchise_id];

	const [token, refreshToken] = await Promise.all([
		signJWT(
			{
				sub: device.uuid,
				type: "device",
				device_id: device.device_id,
				franchise_ids: franchiseIds,
				location_ids: locationIds,
				platform,
				role: "authenticated",
			},
			"4h",
		),
		signJWT(
			{
				sub: device.uuid,
				type: "device-refresh",
				device_id: device.device_id,
				platform,
			},
			"45d",
		),
	]);

	return {
		token,
		refreshToken,
		locationIds,
		franchiseId: location.franchise_id,
	};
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

	const origin = c.req.header("origin");
	if (data.allowed_domains.length > 0 && origin) {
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

	const locationIds = (locations ?? []).map(
		(l: { location_id: number }) => l.location_id,
	);

	const token = await signJWT(
		{
			sub: `site:${data.franchise_id}`,
			type: "site",
			franchise_ids: [data.franchise_id],
			location_ids: locationIds,
			role: "authenticated",
		},
		"7d",
	);

	return c.json({ token });
});

// tells if a token is valid. for project gen
authRoutes.post("/validate-stripe-key", async (c) => {
	let body: { publishableKey?: string };
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	if (!body.publishableKey?.startsWith("pk_")) return c.json({ valid: false });

	const stripeRes = await fetch("https://api.stripe.com/v1/tokens", {
		method: "POST",
		headers: { Authorization: `Bearer ${body.publishableKey}` },
	});

	return c.json({ valid: stripeRes.status !== 401 });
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
		.select(
			"device_id, location_id, app_source, auth_secret_hash, active, uuid",
		)
		.eq("android_id", androidId)
		.maybeSingle();

	if (error || !device || !device.active) {
		return c.json({ error: "Device not registered or inactive" }, 403);
	}

	if (!device.auth_secret_hash || device.auth_secret_hash !== secretHash) {
		return c.json({ error: "Invalid device secret" }, 403);
	}

	const platform = device.app_source ?? "unknown";

	try {
		const { token, refreshToken } = await issueDeviceTokenPair(
			supabase,
			device,
			platform,
		);

		await supabase
			.from("device_activation_requests")
			.update({ status: "claimed" })
			.eq("android_id", androidId)
			.eq("status", "approved");

		return c.json({
			token,
			refreshToken,
			deviceId: device.device_id,
			locationId: device.location_id,
		});
	} catch (e: any) {
		return c.json({ error: e.message }, e.status ?? 500);
	}
});

authRoutes.post("/refresh-device-token", async (c) => {
	let body: { refreshToken?: string };
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Invalid JSON" }, 400);
	}
	if (!body.refreshToken)
		return c.json({ error: "refreshToken required" }, 400);

	let payload: Record<string, unknown>;
	try {
		({ payload } = await jwtVerify(body.refreshToken, getJwtSecret(), {
			issuer: "zorgo-gateway",
		}));
	} catch {
		return c.json({ error: "Invalid or expired refresh token" }, 401);
	}
	if (payload.type !== "device-refresh")
		return c.json({ error: "Invalid token type" }, 401);

	const supabase = getSupabase();
	const { data: device } = await supabase
		.from("devices")
		.select("device_id, location_id, app_source, active, uuid")
		.eq("device_id", payload.device_id)
		.maybeSingle();

	if (!device?.active) return c.json({ error: "Device inactive" }, 403);

	const platform =
		(payload.platform as string | undefined) ?? device.app_source ?? "unknown";

	try {
		const { token, refreshToken } = await issueDeviceTokenPair(
			supabase,
			device,
			platform,
		);
		return c.json({ token, refreshToken });
	} catch (e: any) {
		return c.json({ error: e.message }, e.status ?? 500);
	}
});

authRoutes.post("/dashboard-token", async (c) => {
	const bearerToken = c.req.header("Authorization")?.replace("Bearer ", "");
	if (!bearerToken)
		return c.json({ error: "Missing Authorization header" }, 401);

	const supabase = getSupabase();
	const {
		data: { user },
		error,
	} = await supabase.auth.getUser(bearerToken);
	if (error || !user) return c.json({ error: "Invalid token" }, 401);

	const access = await resolveAccess(supabase, user.id);

	// A franchise entry without locationIds means full-franchise access — the
	// token carries explicit ids, so expand it to every location under them.
	const fullAccessFranchiseIds = Object.entries(access.franchises ?? {})
		.filter(([, f]) => !f.locationIds?.length)
		.map(([franchiseId]) => Number(franchiseId));

	let locationIds = [...access.locationIds];
	if (fullAccessFranchiseIds.length > 0) {
		const { data: allLocations } = await supabase
			.from("locations")
			.select("location_id")
			.in("franchise_id", fullAccessFranchiseIds);

		const expanded = (allLocations ?? []).map(
			(l: { location_id: number }) => l.location_id,
		);
		locationIds = [...new Set([...locationIds, ...expanded])];
	}

	const token = await signJWT(
		{
			sub: user.id,
			type: "dashboard",
			user_id: user.id,
			franchise_ids: access.franchiseIds,
			location_ids: locationIds,
			portal_role: access.portalRole ?? null,
			// Every franchise role the user holds, each answered on its own. A token
			// minted before this claim existed carries no roles and so resolves to no
			// access — the holder re-mints on their next request.
			franchises: access.franchises,
			role: "authenticated",
		},
		// Short-lived: bounds the window between revoking a permission and the
		// token carrying it expiring. AuthStore.getToken() re-mints at exp − 60s.
		"15m",
	);

	return c.json({ token });
});
