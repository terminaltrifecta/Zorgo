import { createHmac } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { supabase } from "../../lib/clients";
import { z } from "zod";
import { Platforms } from "@zorgo/universal";

export const authContext = z.object({
	type: z.enum(["jwt", "api_key", "site", "device"]),
	userId: z.string().optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
	deviceId: z.number().optional(),
	platform: z.string().optional(),
});


// Extend Express's Request so routes can read req.auth without casting.
declare global {
	namespace Express {
		interface Request {
			auth: z.infer<typeof authContext>;
		}
	}
}

type AuthContext = z.infer<typeof authContext>;

/**
 * Auth middleware - validates JWT or API key
 */
export async function authMiddleware(
	req: Request,
	res: Response,
	next: NextFunction,
): Promise<void> {
	// Gateway path: trust signed auth context forwarded by the gateway
	const gatewayCtx = req.headers["x-zorgo-auth-context"] as string | undefined;
	const gatewaySig = req.headers["x-zorgo-auth-sig"] as string | undefined;
	if (gatewayCtx) {
		const expected = createHmac("sha256", process.env.GATEWAY_SECRET!)
			.update(gatewayCtx)
			.digest("hex");
		if (!gatewaySig || gatewaySig !== expected) {
			res.status(401).json({ error: "Invalid gateway signature" });
			return;
		}
		try {
			const ctx = JSON.parse(Buffer.from(gatewayCtx, "base64").toString("utf8"));
			req.auth = authContext.parse(ctx);
			return next();
		} catch {
			res.status(401).json({ error: "Invalid auth context" });
			return;
		}
	}

	const authHeader = req.headers.authorization;
	const apiKey = req.headers["x-zorgo-api-key"] as string | undefined;

	// JWT auth (kiosk/POS)
	if (authHeader?.startsWith("Bearer ")) {
		const token = authHeader.slice(7);
		try {
			const {
				data: { user },
				error,
			} = await supabase.auth.getUser(token);
			if (error || !user) {
				res.status(401).json({ error: "Invalid or expired token" });
				return;
			}
			const deviceId = user.user_metadata?.device_id;
			let perms: { franchise_id: number; location_id: number | null }[] | null =
				null;
			let platform: Platforms | undefined = undefined;

			/**
			 because we're also using devices to authenticate, prioritize
			 device-level permissions over account-level.
			 */
			if (deviceId) {
				const { data: device, error: deviceError } = await supabase
					.from("devices")
					.select("device_id, location_id, auth_user_id, app_source")
					.eq("device_id", deviceId)
					.eq("active", true) // only active devices get through
					.maybeSingle();

				if (deviceError || !device) {
					res.status(403).json({ error: "Device not active or not found" });
					return;
				}

				if (device.auth_user_id && device.auth_user_id !== user.id) {
					res.status(403).json({ error: "Device auth user mismatch" });
					return;
				}

				if (Object.values(Platforms).includes(device.app_source as Platforms)) {
					platform = device.app_source as Platforms;
				}

				const { data, error: permissionsError } = await supabase
					.from("permissions")
					.select("franchise_id, location_id")
					.eq("user_id", user.id);

				if (permissionsError) {
					res.status(403).json({ error: "Failed to load device permissions" });
					return;
				}

				if (data?.length) {
					perms = data;
				} else {
					// Fall back to the device home location for older device-auth users
					// that have not been granted explicit permissions yet.
					const { data: location, error: locationError } = await supabase
						.from("locations")
						.select("franchise_id")
						.eq("location_id", device.location_id)
						.maybeSingle();

					if (locationError || !location) {
						res.status(403).json({ error: "Device location not found" });
						return;
					}

					perms = [
						{
							franchise_id: location.franchise_id,
							location_id: device.location_id,
						},
					];
				}
			} else {

				// i dont really think this block will ever be called... 
				// im keeping it to support devices that dont update i guess

				const { data } = await supabase
					.from("permissions")
					.select("franchise_id, location_id")
					.eq("user_id", user.id);
				perms = data;

				if (!perms?.length) {
					res.status(403).json({ error: "No permissions found" });
					return;
				}
			}

			// Get user permissions


			// Collect all franchise/location IDs
			const specificLocIds = perms
				.filter((p) => p.location_id !== null)
				.map((p) => p.location_id);

			// For franchise-wide access (location_id = null), fetch all locations
			const franchiseIds = perms
				.filter((p) => p.location_id === null)
				.map((p) => p.franchise_id);

			let allLocationIds = [...specificLocIds];
			if (franchiseIds.length > 0) {
				const { data: locs } = await supabase
					.from("locations")
					.select("location_id")
					.in("franchise_id", franchiseIds);
				if (locs) {
					allLocationIds.push(...locs.map((l) => l.location_id));
				}
			}

			req.auth = authContext.parse({
				type: "jwt",
				userId: user.id,
				franchiseIds: [...new Set(perms.map((p) => p.franchise_id))],
				locationIds: [...new Set(allLocationIds)],
				platform,
			});
			return next();
		} catch {
			res.status(401).json({ error: "Token validation failed" });
			return;
		}
	}

	// API key auth (websites)
	if (apiKey) {
		try {
			const { data, error } = await supabase
				.from("api_keys")
				.select("franchise_id, allowed_domains")
				.eq("key_value", apiKey)
				.eq("is_active", true)
				.single();

			if (error || !data) {
				res.status(401).json({ error: "Invalid API key" });
				return;
			}

			// Check domain restriction
			const origin = req.headers.origin || req.headers.referer;
			if (data.allowed_domains?.length > 0 && origin) {
				try {
					const hostname = new URL(origin as string).hostname;
					const allowed = data.allowed_domains.some((d: string) =>
						d.startsWith("*.")
							? hostname.endsWith(d.slice(1)) || hostname === d.slice(2)
							: hostname === d,
					);
					if (!allowed) {
						res.status(403).json({ error: "Domain not allowed" });
						return;
					}
				} catch {
					/* skip if origin can't be parsed */
				}
			}

			// Get franchise locations
			const { data: locs } = await supabase
				.from("locations")
				.select("location_id")
				.eq("franchise_id", data.franchise_id);

			req.auth = authContext.parse({
				type: "api_key",
				franchiseIds: [data.franchise_id],
				locationIds: locs?.map((l) => l.location_id) || [],
			});
			return next();
		} catch {
			res.status(401).json({ error: "API key validation failed" });
			return;
		}
	}

	res.status(401).json({ error: "Authentication required" });
}
