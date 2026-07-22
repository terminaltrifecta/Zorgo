import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { generateToken, consumeToken } from "@zorgo/backend/tokenUtils";
import { supabase, redis } from "../../lib/clients";
import { encryptSecret, decryptSecret } from "./crypto";
import { buildAuthorizeUrl, exchangeCode, refreshAccessToken, listLocations } from "./square";
import type { AppEnv } from "../middleware/auth";
import { log } from "../server";

const OAUTH_PURPOSE = "square_oauth";
const STATE_TTL_SECONDS = 600;
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

// Returns a usable access token, refreshing + persisting if it's near expiry.
async function activeAccessToken(connection: {
	id: number;
	access_token: string;
	refresh_token: string;
	token_expires_at: string | null;
}): Promise<string> {
	const expiresAt = connection.token_expires_at ? new Date(connection.token_expires_at).getTime() : 0;
	if (expiresAt - Date.now() > REFRESH_BUFFER_MS) return decryptSecret(connection.access_token);

	const t = await refreshAccessToken(decryptSecret(connection.refresh_token));
	await supabase
		.from("integration_connections")
		.update({
			access_token: encryptSecret(t.accessToken),
			refresh_token: encryptSecret(t.refreshToken),
			token_expires_at: t.expiresAt,
			updated_at: new Date().toISOString(),
		})
		.eq("id", connection.id);
	return t.accessToken;
}

// ── Public: Square redirects the browser here with no JWT; trust is the state token ──
export const integrationsPublic = new Hono<AppEnv>();

integrationsPublic.get("/square/oauth/callback", async (c) => {
	const siteUrl = process.env.ZORGO_SITE_URL ?? "";
	const back = (status: string) => c.redirect(`${siteUrl}/integrations?connected=square&status=${status}`);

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

// ── Authed: connect init, status, mapping, disconnect ──
export const integrations = new Hono<AppEnv>();

// Integration management is a rep/dashboard tool; portalRole is the grant that
// lets reps act on any franchise. A plain franchise token has none → 403.
integrations.use("*", async (c, next) => {
	if (!c.get("auth")?.portalRole) return c.json({ error: "Forbidden" }, 403);
	await next();
});

integrations.get(
	"/square/connect",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
	async (c) => {
		const { franchiseId } = c.req.valid("query");
		const state = await generateToken(redis, OAUTH_PURPOSE, { franchiseId }, STATE_TTL_SECONDS);
		return c.json({ url: buildAuthorizeUrl(state) });
	},
);

integrations.get(
	"/square/status",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
	async (c) => {
		const { franchiseId } = c.req.valid("query");

		const { data: locations } = await supabase
			.from("locations")
			.select("location_id, location_name")
			.eq("franchise_id", franchiseId);

		const { data: connection } = await supabase
			.from("integration_connections")
			.select("*")
			.eq("franchise_id", franchiseId)
			.eq("provider", "square")
			.maybeSingle();

		if (!connection) return c.json({ connected: false, locations: locations ?? [] });

		const squareLocations = await listLocations(await activeAccessToken(connection));
		const { data: mappings } = await supabase
			.from("location_integrations")
			.select("location_id, external_location_id, enabled")
			.eq("connection_id", connection.id);

		return c.json({
			connected: true,
			merchantId: connection.external_merchant_id,
			locations: locations ?? [],
			squareLocations,
			mappings: mappings ?? [],
		});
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
					externalLocationId: z.string(),
					enabled: z.boolean(),
				}),
			),
		}),
	),
	async (c) => {
		const { franchiseId, mappings } = c.req.valid("json");

		const { data: connection } = await supabase
			.from("integration_connections")
			.select("id")
			.eq("franchise_id", franchiseId)
			.eq("provider", "square")
			.maybeSingle();
		if (!connection) return c.json({ error: "Not connected" }, 400);

		const rows = mappings.map((m) => ({
			location_id: m.locationId,
			provider: "square",
			connection_id: connection.id,
			external_location_id: m.externalLocationId,
			enabled: m.enabled,
			updated_at: new Date().toISOString(),
		}));
		const { error } = await supabase
			.from("location_integrations")
			.upsert(rows, { onConflict: "location_id,provider" });
		if (error) return c.json({ error: error.message }, 500);
		return c.json({ ok: true });
	},
);

integrations.delete(
	"/square",
	zValidator("query", z.object({ franchiseId: z.coerce.number() })),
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
