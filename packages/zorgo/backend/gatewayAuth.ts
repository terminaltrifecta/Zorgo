import { createHmac, timingSafeEqual } from "node:crypto";
import type { Context } from "hono";
import {
	authContextSchema,
	authorize,
	type ActionCapability,
	type Access,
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
): Access | null {
	if (!ctx || !sig) return null;

	// Compared as bytes, not as strings: timingSafeEqual throws on a length
	// mismatch, and a 64-character signature can still decode to the wrong number
	// of bytes. Decoding first also rejects non-hex, which shortens the buffer.
	const expected = createHmac("sha256", secret).update(ctx).digest();
	const actual = Buffer.from(sig, "hex");
	if (actual.length !== expected.length) return null;
	if (!timingSafeEqual(actual, expected)) return null;

	try {
		return authContextSchema.parse(
			JSON.parse(Buffer.from(ctx, "base64").toString("utf8")),
		);
	} catch {
		return null;
	}
}

/**
 * `franchiseOf` derives the franchise this request is about, and must read it
 * from the *resource* rather than from client input (OWASP API1:2023 BOLA).
 * Returning null denies, so a resource that cannot be resolved fails closed. It
 * is required, because `capability` is answered by the franchise and a route
 * that cannot name one has no question to ask.
 *
 * `portal` opts the route into portal roles satisfying the tenant half — per
 * route rather than global, so converting a route to a guard cannot silently
 * widen it.
 */
interface GuardOptions<T> {
	capability?: ActionCapability;
	franchiseOf: (source: T) => number | null | Promise<number | null>;
	portal?: boolean;
}

// The minimum hono env the guard needs. `undefined` is deliberate: it mirrors the
// unset variable, so a route mounted above the auth middleware is a denial rather
// than a type error nobody sees until runtime.
type AuthedContext = Context<{ Variables: { auth: Access | undefined } }>;

// The branch is `authorize`'s overloads, not a behavioural difference: an action
// capability may only be asked with a franchise, so the two shapes cannot be one
// object literal. Shared so the hono and express guards cannot drift apart.
const allowed = <T>(
	auth: Access | undefined,
	franchiseId: number | null,
	o: GuardOptions<T>,
) =>
	o.capability
		? authorize(auth, { capability: o.capability, franchiseId, portal: o.portal })
		: authorize(auth, { franchiseId, portal: o.portal });

/**
 * Authorization guard for hono routes in any backend service, run after the
 * auth middleware has set `auth`. The question itself is `authorize`'s; this
 * only resolves the franchise and turns a false into a 403.
 *
 *   app.post("/refund", requireAccess({ capability: "orders.refund", franchiseOf: fromOrder }), handler);
 *   app.use("/:franchiseId/*", requireAccess({ franchiseOf: fromParam }), handler);
 */
export function requireAccess<C extends AuthedContext = AuthedContext>(
	options: GuardOptions<C>,
) {
	return async (c: C, next: () => Promise<void>) => {
		if (!allowed(c.get("auth"), await options.franchiseOf(c), options))
			return c.json({ error: "Forbidden" }, 403);

		return next();
	};
}

/**
 * The same guard for express, so agent_service asks the question the way
 * main_service does. `franchiseOf` receives express's request, so a route reads
 * its franchise the way express routes read everything else.
 *
 *   router.get("/", requireAccessExpress({ franchiseOf: (req) => Number(req.query.franchiseId) }), handler);
 */
export function requireAccessExpress<Req extends { auth?: Access }>(
	options: GuardOptions<Req>,
) {
	return async (
		req: Req,
		res: { status(code: 403): { json(body: unknown): unknown } },
		next: (err?: unknown) => void,
	) => {
		try {
			// `franchiseOf` may hit the database, and express 4 does not forward a
			// rejected async handler — so it is caught here rather than surfacing as
			// an unhandled rejection that leaves the request hanging.
			if (!allowed(req.auth, await options.franchiseOf(req), options)) {
				res.status(403).json({ error: "Forbidden" });
				return;
			}
			next();
		} catch (err) {
			next(err);
		}
	};
}
