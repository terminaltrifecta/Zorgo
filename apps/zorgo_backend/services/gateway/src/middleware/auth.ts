import { jwtVerify } from "jose";
import type { MiddlewareHandler } from "hono";
import type { AuthContext, CapabilityOverrides, FranchiseRole } from "@zorgo/universal";
import { log, event } from "../logger";

function getJwtSecret() {
	return new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET!);
}

async function verifyJWT(token: string): Promise<AuthContext | null> {
	try {
		const { payload } = await jwtVerify(token, getJwtSecret(), {
			issuer: "zorgo-gateway",
		});
		let ctx: AuthContext | null = null;

		console.log("[PAYLOAD]", payload);
		if (payload.type === "site") {
			ctx = {
				type: "site",
				franchiseIds: payload.franchise_ids as number[],
				locationIds: payload.location_ids as number[]
			};
		} else if (payload.type === "device") {
			ctx = {
				type: "device",
				franchiseIds: payload.franchise_ids as number[],
				locationIds: payload.location_ids as number[],
				deviceId: payload.device_id as number,
				platform: payload.platform as string
			};
		} else if (payload.type === "dashboard") {
			ctx = {
				type: "dashboard",
				franchiseIds: payload.franchise_ids as number[],
				locationIds: payload.location_ids as number[],
				userId: payload.user_id as string,
				portalRole: (payload.portal_role as "admin" | "rep" | null) ?? null,
				ztechRole: (payload.ztech_role as FranchiseRole | null) ?? undefined,
				overrides: (payload.overrides as CapabilityOverrides | null) ?? undefined,
				franchises: (payload.franchises as AuthContext["franchises"]) ?? undefined
			};
		}
		logAuth(ctx, payload as Record<string, unknown>);
		return ctx;
	} catch (error) {

		console.error("[ERROR]", error);
		return null;
	}
}

function logAuth(ctx: AuthContext | null, payload: Record<string, unknown>) {
	log.info({ exp: payload.exp, sub: payload.sub, ...ctx }, "[gateway:auth] decoded JWT");
}

export const auth: MiddlewareHandler = async (c, next) => {
	const token = c.req.header("Authorization")?.replace("Bearer ", "");
	if (!token) return c.json({ error: "Unauthorized" }, 401);
	const ctx = await verifyJWT(token);
	if (!ctx) return c.json({ error: "Unauthorized" }, 401);
	c.set("auth", ctx);
	event.context({
		user_id: "userId" in ctx ? ctx.userId : null,
		device_id: "deviceId" in ctx ? ctx.deviceId : null,
	});
	return next();
};
