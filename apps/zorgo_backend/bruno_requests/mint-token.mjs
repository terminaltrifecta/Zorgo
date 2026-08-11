// Mints a gateway JWT locally, with the same claims, secret, and issuer that
// POST /auth/dashboard-token and /auth/site-token hand out. Use it when the
// Sign In -> Get Dashboard Token chain is unavailable: it needs the Bruno
// secrets `test_user_password` and `supabase_service_key`, which are stored
// encrypted per-machine and are not in the repo.
//
//   node mint-token.mjs ../services/gateway/.env            # dashboard token
//   node mint-token.mjs ../services/gateway/.env site       # site token
//
// Paste the output into the matching env var in environments/local.bru. The
// token only verifies against a gateway running with the same
// SUPABASE_JWT_SECRET as the .env you pass in.
//
// Dev-only. node stdlib only, so it runs from anywhere with no install.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

// The Bruno test account: test@zorgotech.com, franchise 11 (Zorgo Culinary
// Services), location 15, full access. Same fixture the Auth folder documents.
const USER_ID = "1adf530c-ebf0-4b1b-8752-ceed95d7c2bd";
const FRANCHISE_IDS = [11];
const LOCATION_IDS = [15];

const envPath = process.argv[2];
const type = process.argv[3] ?? "dashboard";

if (!envPath) {
	console.error("usage: node mint-token.mjs <path/to/gateway/.env> [dashboard|site]");
	process.exit(1);
}

const env = Object.fromEntries(
	readFileSync(envPath, "utf8")
		.split("\n")
		.filter((line) => line.includes("=") && !line.trim().startsWith("#"))
		.map((line) => {
			const split = line.indexOf("=");
			return [
				line.slice(0, split).trim(),
				line.slice(split + 1).trim().replace(/^["']|["']$/g, ""),
			];
		}),
);

if (!env.SUPABASE_JWT_SECRET) {
	console.error(`no SUPABASE_JWT_SECRET in ${envPath}`);
	process.exit(1);
}

const claims = {
	dashboard: { sub: "test@zorgotech.com", type: "dashboard", user_id: USER_ID, portal_role: null },
	site: { sub: `site:${FRANCHISE_IDS[0]}`, type: "site" },
}[type];

if (!claims) {
	console.error(`unknown token type "${type}" — expected dashboard or site`);
	process.exit(1);
}

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

const header = b64({ alg: "HS256", typ: "JWT" });
const payload = b64({
	...claims,
	franchise_ids: FRANCHISE_IDS,
	location_ids: LOCATION_IDS,
	role: "authenticated",
	iss: "zorgo-gateway",
	exp: Math.floor(Date.now() / 1000) + 8 * 3600,
});
const signature = createHmac("sha256", env.SUPABASE_JWT_SECRET)
	.update(`${header}.${payload}`)
	.digest("base64url");

console.log(`${header}.${payload}.${signature}`);
