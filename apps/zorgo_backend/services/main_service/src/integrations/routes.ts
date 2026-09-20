import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { authorize } from "@zorgo/universal";
import { generateToken, consumeToken } from "@zorgo/backend/tokenUtils";
import { encryptSecret } from "@zorgo/backend/integrations/crypto";
import { buildAuthorizeUrl, exchangeCode, listLocations } from "@zorgo/backend/integrations/square/oauth";
import { activeAccessToken } from "@zorgo/backend/integrations/connection";
import { mirrorOrder } from "@zorgo/backend/integrations/outbound";
import { verify, parse } from "@zorgo/backend/integrations/square/webhook";
import { supabase, redis } from "../../lib/clients";
import { resolveOrderId, completeOrder, cancelOrder } from "./inbound";
import { requireAccess, type AppEnv, type AppContext } from "../middleware/auth";
import { log } from "../server";

const OAUTH_PURPOSE = "square_oauth";
const STATE_TTL_SECONDS = 600;

// client-safe connection columns — access/refresh tokens deliberately excluded
const CONNECTION_COLUMNS =
	"id, franchise_id, provider, external_merchant_id, token_expires_at, created_at, updated_at";

// A franchise owner may manage their own; a rep (portalRole) may manage any.
const franchiseFromQuery = (c: AppContext) => {
	const franchiseId = Number(c.req.query("franchiseId"));
	return Number.isInteger(franchiseId) ? franchiseId : null;
};

const franchiseFromBody = async (c: AppContext) => {
	const { franchiseId } = await c.req.json<{ franchiseId?: unknown }>();
	return Number.isInteger(franchiseId) ? (franchiseId as number) : null;
};

const ownerOrRep = (franchiseOf: (c: AppContext) => number | null | Promise<number | null>) =>
	requireAccess<AppContext>({ franchiseOf, portal: true });

// ── Public: Square redirects the browser here with no JWT; trust is the state token ──
export const integrationsPublic = new Hono<AppEnv>();

integrationsPublic.get("/square/oauth/callback", async (c) => {
	const siteUrl = process.env.ZORGO_SITE_URL ?? "";
	const back = (status: string) => c.redirect(`${siteUrl}/integrations/square?connected=square&status=${status}`);

	const { code, state, error } = c.req.query();
	if (error || !code || !state) return back("denied");

	const payload = await consumeToken<{ franchiseId: number }>(redis, state, OAUTH_PURPOSE);
	if (!payload) return back("expired");

	try {
		const t = await exchangeCode(code);
		await supabase.from("integration_connections").upsert(
			{
				franchise_id: payload.franchiseId,
				provider: "square",
				external_merchant_id: t.merchantId,
				access_token: encryptSecret(t.accessToken),
				refresh_token: encryptSecret(t.refreshToken),
				token_expires_at: t.expiresAt,
				updated_at: new Date().toISOString(),
			},
			{ onConflict: "franchise_id,provider" },
		);
		return back("ok");
	} catch (e) {
		log.error(e, "[integrations] square oauth callback failed");
		return back("error");
	}
});

// Square posts fulfillment updates here (no JWT; trust is the HMAC signature).
// Always 200 once verified so Square stops retrying a delivered event; a
// processing failure returns 500 so Square retries it.
integrationsPublic.post("/square/webhook", async (c) => {
	const rawBody = await c.req.text();
	const signature = c.req.header("x-square-hmacsha256-signature") ?? "";
	if (!verify(rawBody, signature)) return c.json({ error: "invalid signature" }, 403);

	const event = parse(rawBody);
	if (!event) return c.json({ ok: true }); // ack events we don't act on

	const orderId = await resolveOrderId("square", event.externalOrderId);
	if (!orderId) return c.json({ ok: true }); // not one of ours

	try {
		if (event.action === "complete") await completeOrder(orderId);
		else await cancelOrder(orderId, "square");
	} catch (e) {
		log.error(e, `[integrations] square webhook ${event.action} failed for order ${orderId}`);
		return c.json({ error: "processing failed" }, 500);
	}
	return c.json({ ok: true });
});

// ── Authed: connect init, status, remote locations, mapping, disconnect ──
export const integrations = new Hono<AppEnv>();

integrations.get(
	"/square/connect",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
	ownerOrRep(franchiseFromQuery),
	async (c) => {
		const { franchiseId } = c.req.valid("query");
		const state = await generateToken(redis, OAUTH_PURPOSE, { franchiseId }, STATE_TTL_SECONDS);
		return c.json({ url: buildAuthorizeUrl(state) });
	},
);

// Replays a failed/stuck outbound sync — same enqueue path as the order.paid
// event, so it's a no-op if the order already synced. Provider-agnostic like
// mirrorOrder itself; portal-only since this is an internal ops action.
integrations.post(
	"/retry",
	zValidator("json", z.object({ orderId: z.coerce.number().int() })),
	async (c) => {
		if (!authorize(c.get("auth"), { portal: true })) return c.json({ error: "Forbidden" }, 403);
		const { orderId } = c.req.valid("json");
		await mirrorOrder(orderId);
		return c.json({ ok: true });
	},
);

// Connection + mappings straight from the DB — no live Square call, so an
// expired token can't break this view. Remote locations load separately.
integrations.get(
	"/square/status",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
	ownerOrRep(franchiseFromQuery),
	async (c) => {
		const { franchiseId } = c.req.valid("query");

		const { data: connection } = await supabase
			.from("integration_connections")
			.select(CONNECTION_COLUMNS)
			.eq("franchise_id", franchiseId)
			.eq("provider", "square")
			.maybeSingle();

		if (!connection) return c.json({ connection: null, mappings: [] });

		const { data: mappings } = await supabase
			.from("location_integrations")
			.select("*")
			.eq("connection_id", connection.id);

		return c.json({ connection, mappings: mappings ?? [] });
	},
);

// The provider's mappable locations — the one live Square call, isolated here.
integrations.get(
	"/square/remote-locations",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
	ownerOrRep(franchiseFromQuery),
	async (c) => {
		const { franchiseId } = c.req.valid("query");

		const { data: connection } = await supabase
			.from("integration_connections")
			.select("id, provider, access_token, refresh_token, token_expires_at")
			.eq("franchise_id", franchiseId)
			.eq("provider", "square")
			.maybeSingle();
		if (!connection) return c.json({ error: "Not connected" }, 400);

		const locations = await listLocations(await activeAccessToken(connection));
		return c.json(locations);
	},
);

integrations.put(
	"/square/locations",
	zValidator(
		"json",
		z.object({
			franchiseId: z.coerce.number(),
			mappings: z.array(
				z.object({
					locationId: z.number(),
					// null unlinks: the row is deleted rather than upserted.
					externalLocationId: z.string().nullable(),
					enabled: z.boolean(),
				}),
			),
		}),
	),
	ownerOrRep(franchiseFromBody),
	async (c) => {
		const { franchiseId, mappings } = c.req.valid("json");

		const { data: connection } = await supabase
			.from("integration_connections")
			.select("id")
			.eq("franchise_id", franchiseId)
			.eq("provider", "square")
			.maybeSingle();
		if (!connection) return c.json({ error: "Not connected" }, 400);

		const unlinked = mappings.filter((m) => !m.externalLocationId).map((m) => m.locationId);
		if (unlinked.length) {
			const { error } = await supabase
				.from("location_integrations")
				.delete()
				.eq("provider", "square")
				.in("location_id", unlinked);
			if (error) return c.json({ error: error.message }, 500);
		}

		const rows = mappings
			.filter((m) => m.externalLocationId)
			.map((m) => ({
				location_id: m.locationId,
				provider: "square",
				connection_id: connection.id,
				external_location_id: m.externalLocationId,
				enabled: m.enabled,
				updated_at: new Date().toISOString(),
			}));
		if (rows.length) {
			const { error } = await supabase
				.from("location_integrations")
				.upsert(rows, { onConflict: "location_id,provider" });
			if (error) return c.json({ error: error.message }, 500);
		}
		return c.json({ ok: true });
	},
);

integrations.delete(
	"/square",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
	ownerOrRep(franchiseFromQuery),
	async (c) => {
		const { franchiseId } = c.req.valid("query");
		const { error } = await supabase
			.from("integration_connections")
			.delete()
			.eq("franchise_id", franchiseId)
			.eq("provider", "square");
		if (error) return c.json({ error: error.message }, 500);
		return c.json({ ok: true });
	},
);
