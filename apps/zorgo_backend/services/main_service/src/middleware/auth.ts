import type { MiddlewareHandler, Context } from "hono";
import type { AuthContext } from "@zorgo";
import { verifyGatewayAuth } from "@zorgo/backend/gatewayAuth";
import { event } from "../server";

export type { AuthContext };
export { requireAccess } from "@zorgo/backend/gatewayAuth";
export type AppEnv = { Variables: { auth: AuthContext | undefined } };
export type AppContext = Context<AppEnv>;

// Every route mounted below this requires a gateway-signed auth context: a
// missing header means the request did not come through the gateway, so it is
// rejected rather than run without auth.
export function createAuthMiddleware(gatewaySecret: string): MiddlewareHandler<AppEnv> {
	return async (c, next) => {
		const auth = verifyGatewayAuth(
			c.req.header("x-zorgo-auth-context"),
			c.req.header("x-zorgo-auth-sig"),
			gatewaySecret,
		);

		if (!auth) return c.json({ error: "Unauthorized" }, 401);

		c.set("auth", auth);
		event.context({
			user_id: auth.userId ?? null,
			device_id: auth.deviceId ?? null,
		});

		await next();
	};
}
