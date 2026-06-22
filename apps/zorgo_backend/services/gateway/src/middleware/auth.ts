import { jwtVerify } from "jose";
import type { MiddlewareHandler } from "hono";
import type { AuthContext } from "@zorgo/universal";

function getJwtSecret() {
	return new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!);
}

async function verifyJWT(token: string): Promise<AuthContext | null> {
	try {
		const { payload } = await jwtVerify(token, getJwtSecret(), {
			issuer: "zorgo-gateway",
		});
		if (payload.type === "site") {
			return {
				type: "site",
				franchiseIds: payload.franchise_ids as number[],
				locationIds: payload.location_ids as number[],
			};
		}
		if (payload.type === "device") {
			return {
				type: "device",
				franchiseIds: payload.franchise_ids as number[],
				locationIds: payload.location_ids as number[],
				deviceId: payload.device_id as number,
				platform: payload.platform as string,
			};
		}
		if (payload.type === "dashboard") {
			return {
				type: "dashboard",
				franchiseIds: payload.franchise_ids as number[],
				locationIds: payload.location_ids as number[],
				userId: payload.user_id as string,
			};
		}
		return null;
	} catch {
		return null;
	}
}

export const auth: MiddlewareHandler = async (c, next) => {
	const token = c.req.header("Authorization")?.replace("Bearer ", "");
	if (!token) return c.json({ error: "Unauthorized" }, 401);
	const ctx = await verifyJWT(token);
	if (!ctx) return c.json({ error: "Unauthorized" }, 401);
	c.set("auth", ctx);
	return next();
};
