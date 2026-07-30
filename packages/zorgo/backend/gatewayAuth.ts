import { createHmac, timingSafeEqual } from "node:crypto";
import {
	authContextSchema,
	requireAccess,
	type ActionCapability,
	type AuthContext,
} from "../universal/capabilities";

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

/**
 * Express binding for `requireAccess`, which is typed structurally so hono and
 * express can share one guard rather than each service growing its own. Typed
 * structurally here too — this package does not depend on express.
 *
 *   router.get("/", requireAccessExpress({ franchiseOf: (req) => Number(req.query.franchiseId) }), handler);
 *
 * `franchiseOf` receives express's request rather than the adapter, so a route
 * reads its franchise the way express routes read everything else.
 */
export function requireAccessExpress<Req extends { auth?: AuthContext }>(options: {
	capability?: ActionCapability;
	franchiseOf: (req: Req) => number | null | Promise<number | null>;
	portal?: boolean;
}) {
	return (
		req: Req,
		res: { status(code: 403): { json(body: unknown): unknown } },
		next: () => void,
	) => {
		const guard = requireAccess({
			capability: options.capability,
			portal: options.portal,
			franchiseOf: () => options.franchiseOf(req),
		});

		// Returned, not fired and forgotten: `franchiseOf` may hit the database, so
		// the guard is always async and a caller that drops this promise cannot see
		// it reject. Express ignores the return value.
		return guard(
			{
				get: () => req.auth,
				// express's res.json returns express's Response, not the fetch one
				json: (body, status) => res.status(status).json(body) as unknown as Response,
			},
			async () => next(),
		);
	};
}
