import type { RequestHandler } from "express";
import type { AuthContext } from "@zorgo";
import { verifyGatewayAuth } from "@zorgo/backend/gatewayAuth";

declare global {
	namespace Express {
		interface Request {
			auth?: AuthContext;
		}
	}
}

/**
 * Requires a gateway-signed auth context. `/internal` carries its own shared
 * secret and is called service-to-service, so it stays outside this.
 */
export const gatewayAuth: RequestHandler = (req, res, next) => {
	const auth = verifyGatewayAuth(
		req.header("x-zorgo-auth-context"),
		req.header("x-zorgo-auth-sig"),
		process.env.GATEWAY_SECRET!,
	);

	if (!auth) {
		res.status(401).json({ error: "Unauthorized" });
		return;
	}

	req.auth = auth;
	next();
};
