/**
 * Simple Authentication Middleware for Zorgo Backend
 *
 * Two auth methods:
 * 1. JWT (kiosk/POS) - Authorization: Bearer <token>
 * 2. API Key (websites) - X-Zorgo-Api-Key: <key>
 */

import { Request, Response, NextFunction } from "express";
import { supabase } from "../../lib/clients";
import { z } from "zod";

export const authContext = z.object({
	type: z.enum(["jwt", "api_key"]),
	userId: z.string().optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
});

type AuthContext = z.infer<typeof authContext>;

/**
 * Auth middleware - validates JWT or API key
 */
export async function authMiddleware(
	req: Request,
	res: Response,
	next: NextFunction,
): Promise<void> {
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

			// Get user permissions
			const { data: perms } = await supabase
				.from("permissions")
				.select("franchise_id, location_id")
				.eq("user_id", user.id);

			if (!perms?.length) {
				res.status(403).json({ error: "No permissions found" });
				return;
			}

			// Collect all franchise/location IDs
			const franchiseIds = [...new Set(perms.map((p) => p.franchise_id))];
			const specificLocIds = perms
				.filter((p) => p.location_id !== null)
				.map((p) => p.location_id);

			// For franchise-wide access (location_id = null), fetch all locations
			const franchisesWithFullAccess = perms
				.filter((p) => p.location_id === null)
				.map((p) => p.franchise_id);

			let allLocationIds = [...specificLocIds];
			if (franchisesWithFullAccess.length > 0) {
				const { data: locs } = await supabase
					.from("locations")
					.select("location_id")
					.in("franchise_id", franchisesWithFullAccess);
				if (locs) {
					allLocationIds.push(...locs.map((l) => l.location_id));
				}
			}

			(req as any).auth = authContext.parse({
				type: "jwt",
				userId: user.id,
				franchisesWithFullAccess,
				locationIds: [...new Set(allLocationIds)],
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

			(req as any).auth = authContext.parse({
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
