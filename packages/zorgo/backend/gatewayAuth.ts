import { createHmac, timingSafeEqual } from "node:crypto";
import { authContextSchema, type AuthContext } from "../universal/capabilities";

/**
 * Verifies the HMAC-signed auth context the gateway forwards to backend
 * services. Null means the header is missing, forged, or unparseable — all of
 * which are rejections, since no service is reachable except through the
 * gateway and the gateway always signs.
 */
export function verifyGatewayAuth(
	ctx: string | undefined,
	sig: string | undefined,
	secret: string,
): AuthContext | null {
	if (!ctx || !sig) return null;

	const expected = createHmac("sha256", secret).update(ctx).digest("hex");
	if (sig.length !== expected.length) return null;
	if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;

	try {
		return authContextSchema.parse(
			JSON.parse(Buffer.from(ctx, "base64").toString("utf8")),
		);
	} catch {
		return null;
	}
}
