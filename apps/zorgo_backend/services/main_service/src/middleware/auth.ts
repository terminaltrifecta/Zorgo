import { createHmac } from "node:crypto";
import type { MiddlewareHandler, Context } from "hono";
import { authContextSchema, type AuthContext } from "@zorgo";
import { event } from "../server";

export type { AuthContext };
export { requireCapability } from "@zorgo";
export type AppEnv = { Variables: { auth: AuthContext | undefined } };
export type AppContext = Context<AppEnv>;

// Parses the HMAC-signed auth context forwarded by the gateway.
// main_service is private-network only — all requests arrive via gateway.
export function createAuthMiddleware(gatewaySecret: string): MiddlewareHandler<AppEnv> {
	return async (c, next) => {
		const ctx = c.req.header("x-zorgo-auth-context");
		const sig = c.req.header("x-zorgo-auth-sig");

		if (!ctx) {
			await next();
			return;
		}

		const expected = createHmac("sha256", gatewaySecret).update(ctx).digest("hex");
		if (!sig || sig !== expected) {
			return c.json({ error: "Invalid gateway signature" }, 401);
		}

		try {
			const parsed = authContextSchema.parse(JSON.parse(Buffer.from(ctx, "base64").toString("utf8")));
			c.set("auth", parsed);
			event.context({
				user_id: parsed.userId ?? null,
				device_id: parsed.deviceId ?? null,
			});
		} catch {
			return c.json({ error: "Invalid auth context" }, 401);
		}

		await next();
	};
}
