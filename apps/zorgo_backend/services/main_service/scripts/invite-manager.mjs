/**
 * Invites a user as manager on a franchise through the real gateway → main_service
 * /invites endpoint, then opts them into notification categories so locally-triggered
 * emails have somewhere to land without anyone visiting the settings UI first.
 *
 * By default opts into every built-in category (careers, questions, catering — every
 * location). Pass --categories to narrow it, e.g. only careers, or only a franchise's
 * custom contact-form slot (e.g. "food_truck" — see franchiseFeatureConfigs.ts).
 *
 * Custom slots (anything not in careers/questions/catering) are capability-free by
 * design — no account needed, just an email on the franchise's contact config — so a
 * --categories list containing ONLY custom slot keys skips the invite/account entirely
 * and just points that slot's inbox at the given address.
 *
 * Pass --silent to still create the account/grant (settings need somewhere to land)
 * but skip the "you've been invited" email — for people who've already given express
 * permission to receive emails but shouldn't get a login link to a half-built site.
 *
 * --categories=catering defaults to every location on the franchise. Pass
 * --locations=1,2 to scope catering_notify to specific location ids instead.
 *
 * Mints its own short-lived dashboard JWT — the same shape gateway's own
 * POST /auth/dashboard-token issues — signed with gateway's SUPABASE_JWT_SECRET.
 * INVITER_EMAIL must already hold staff.manage on the target franchise (owner/manager);
 * canGrant is enforced exactly as it would be for a real dashboard session, since this
 * goes through the actual endpoint, not a DB shortcut.
 *
 *   pnpm invite:manager someone@example.com
 *   pnpm invite:manager someone@example.com --categories=careers
 *   pnpm invite:manager trucks@example.com --categories=food_truck
 *   pnpm invite:manager someone@example.com --categories=questions,food_truck
 *   pnpm invite:manager someone@example.com --silent
 *   pnpm invite:manager someone@example.com --categories=catering --locations=3,7 --silent
 *   ZORGO_FRANCHISE_ID=15 INVITER_EMAIL=owner@shop.com pnpm invite:manager someone@example.com
 *
 * Requires gateway running locally (GATEWAY_URL, default http://localhost:3000).
 */
import "dotenv/config";
import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SignJWT } from "jose";
import { resolveAccess } from "@zorgo/universal";
import { fetchUserSettings, updateUserSettings } from "@zorgo/universal/utils/userSettingsUtils";
import { CONTACT_CATEGORIES } from "@zorgo/universal/schemas/userSettingsSchema";
import { getFranchiseFeatureConfig } from "@zorgo/universal/franchiseFeatureConfigs";
import { supabase } from "../lib/clients.ts";

// Gateway's JWT secret lives in its own .env, not main_service's — load it alongside.
const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: resolve(__dirname, "../../gateway/.env") });

const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://localhost:3000";
const FRANCHISE_ID = Number(process.env.ZORGO_FRANCHISE_ID ?? 15);
const INVITER_EMAIL = process.env.INVITER_EMAIL ?? "kcjayd@gmail.com";
const APP_URL = process.env.ZORGO_SITE_URL ?? "http://localhost:3001";

const [email, ...flags] = process.argv.slice(2).filter((a) => a !== undefined);
if (!email) {
	console.error(
		"usage: pnpm invite:manager <email> [--categories=careers,questions,catering,<custom-slot-key>] [--locations=1,2] [--silent]",
	);
	process.exit(1);
}

const categoriesFlag = flags.find((f) => f.startsWith("--categories="))?.slice("--categories=".length);
// Unset ⇒ everything, same as before this flag existed.
const requested = categoriesFlag ? categoriesFlag.split(",").map((s) => s.trim()).filter(Boolean) : ["careers", "questions", "catering"];

const silent = flags.includes("--silent");
const locationsFlag = flags.find((f) => f.startsWith("--locations="))?.slice("--locations=".length);
const requestedLocationIds = locationsFlag
	? locationsFlag.split(",").map((s) => Number(s.trim())).filter(Boolean)
	: null;

const contactCats = requested.filter((c) => CONTACT_CATEGORIES.includes(c));
const wantsCatering = requested.includes("catering");
// Anything left is a franchise-specific custom slot key (food_truck, etc.) — see
// resolveContactSlot in franchiseFeatureConfigs.ts for how these route at send-time.
const customSlotKeys = requested.filter((c) => c !== "catering" && !CONTACT_CATEGORIES.includes(c));

const needsAccount = contactCats.length > 0 || wantsCatering;

async function signDashboardJWT(userId, access) {
	const secret = new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET);
	return new SignJWT({
		sub: userId,
		type: "dashboard",
		user_id: userId,
		franchise_ids: access.franchiseIds,
		location_ids: access.locationIds,
		portal_role: access.portalRole ?? null,
		franchises: access.franchises,
		role: "authenticated",
	})
		.setProtectedHeader({ alg: "HS256" })
		.setIssuer("zorgo-gateway")
		.setExpirationTime("5m")
		.sign(secret);
}

if (needsAccount) {
	console.log(`[1/3] Resolving inviter access for ${INVITER_EMAIL}…`);
	const { data: inviterRows } = await supabase.rpc("get_user_id_by_email", { user_email: INVITER_EMAIL });
	const inviter = inviterRows?.[0];
	if (!inviter) {
		console.error(`No account found for INVITER_EMAIL=${INVITER_EMAIL}`);
		process.exit(1);
	}

	const access = await resolveAccess(supabase, inviter.id);
	if (!access.franchises?.[FRANCHISE_ID]) {
		console.error(`${INVITER_EMAIL} holds no grant on franchise ${FRANCHISE_ID} — cannot invite through it.`);
		process.exit(1);
	}

	console.log(`[2/3] ${silent ? "Silently granting" : "Inviting"} ${email} as manager on franchise ${FRANCHISE_ID}…`);
	const token = await signDashboardJWT(inviter.id, access);
	const res = await fetch(`${GATEWAY_URL}/invites`, {
		method: "POST",
		headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
		body: JSON.stringify({
			email,
			appUrl: APP_URL,
			grant: { franchise_id: FRANCHISE_ID, role: "manager" },
			silent,
		}),
	});
	const body = await res.json();
	if (!res.ok) {
		console.error(`Invite failed (${res.status}):`, body);
		process.exit(1);
	}

	console.log(`[3/3] Opting ${email} into: ${[...contactCats, ...(wantsCatering ? ["catering"] : [])].join(", ")}…`);
	const { data: inviteeRows } = await supabase.rpc("get_user_id_by_email", { user_email: email });
	const invitee = inviteeRows?.[0];
	if (!invitee) {
		console.error(`Invite reported success but no auth user found for ${email} — cannot set preferences.`);
		process.exit(1);
	}

	const settingsPatch = {};
	if (contactCats.length) settingsPatch.contact_notify = { email: contactCats, sms: [] };
	if (wantsCatering) {
		let locationIds = requestedLocationIds;
		if (!locationIds) {
			const { data: locations } = await supabase.from("locations").select("location_id").eq("franchise_id", FRANCHISE_ID);
			locationIds = (locations ?? []).map((l) => l.location_id);
		}
		settingsPatch.catering_notify = { email: locationIds, sms: [] };
	}

	const existingSettings = await fetchUserSettings(invitee.id, supabase);
	await updateUserSettings(invitee.id, existingSettings, settingsPatch, supabase);
}

if (customSlotKeys.length) {
	console.log(`[custom] Pointing slot(s) ${customSlotKeys.join(", ")} at ${email}…`);
	const config = (await getFranchiseFeatureConfig(FRANCHISE_ID, "contact")) ?? { forms: [] };
	const forms = config.forms ?? [];

	for (const key of customSlotKeys) {
		const existing = forms.find((f) => f.key === key);
		if (existing) {
			existing.email = email;
			existing.enabled = true;
		} else {
			forms.push({ key, enabled: true, email, label: key });
		}
	}

	// Custom slots are a plain address, not an account — service-role write, same as any
	// other seed script here. (upsertFranchiseFeatureConfig is RLS-bound to an
	// authenticated dashboard session, which this script isn't, so it can't be reused as-is.)
	const { error } = await supabase
		.from("franchise_feature_config")
		.upsert({ franchise_id: FRANCHISE_ID, feature: "contact", config: { forms } }, { onConflict: "franchise_id,feature" });
	if (error) {
		console.error("Failed to update custom slot(s):", error.message);
		process.exit(1);
	}
}

console.log(`\n✅ Done.`);
if (needsAccount) console.log(`   ${email} is a manager on franchise ${FRANCHISE_ID}${silent ? " (no email sent)" : ""}.`);
if (customSlotKeys.length) console.log(`   ${email} now receives: ${customSlotKeys.join(", ")}.`);
process.exit(0);
