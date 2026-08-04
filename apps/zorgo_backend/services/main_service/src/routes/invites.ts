import { Hono } from "hono";
import { z } from "zod";
import {
	FRANCHISE_ROLES,
	authorize,
	inviteGrantSchema,
	type Access,
	type FranchiseRole,
	type InviteGrant,
	type PortalRole,
} from "@zorgo/universal";
import { supabase, resend } from "../../lib/clients";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const inviteSchema = z.object({
	email: z.string().email(),
	appUrl: z.string().url(),
	grant: inviteGrantSchema,
});

// Nobody hands out more than they hold. staff.manage alone is not enough on the franchise
// axis: a manager holds it, and without the rank check could invite a second account of
// their own as owner. Portal staff hold it without holding any franchise role, which is
// the cross-franchise grant the portal exists for.
export function canGrant(auth: Access | undefined, grant: InviteGrant): boolean {
	if ("portal_role" in grant)
		return authorize(auth, {
			portal: true,
			capability: "staff.manage",
			franchiseId: null,
		});

	if (!authorize(auth, { franchiseId: grant.franchise_id, capability: "staff.manage" }))
		return false;

	const callerRole = auth?.franchises?.[grant.franchise_id]?.role;
	if (!callerRole) return true;
	return FRANCHISE_ROLES.indexOf(grant.role) >= FRANCHISE_ROLES.indexOf(callerRole);
}

// Re-granting replaces rather than stacks — the unique indexes allow one portal row and
// one row per franchise per user, so the delete is scoped to the axis being written.
async function applyGrant(userId: string, grant: InviteGrant) {
	const stale = supabase.from("permissions").delete().eq("user_id", userId);
	await ("portal_role" in grant
		? stale.not("portal_role", "is", null)
		: stale.eq("franchise_id", grant.franchise_id).is("portal_role", null));

	return supabase.from("permissions").insert({ user_id: userId, ...grant });
}

// The only place an invite cares which axis it is: what to call the grant in the email.
async function grantLabel(grant: InviteGrant): Promise<string> {
	if ("portal_role" in grant)
		return `${titleCase(grant.portal_role)} access to the Zorgo portal`;

	const { data } = await supabase
		.from("franchises")
		.select("name")
		.eq("franchise_id", grant.franchise_id)
		.maybeSingle();

	return `${titleCase(grant.role)} access to ${data?.name ?? "your restaurant"}`;
}

const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1);

// Deliberately not canGrant's check: seeing who your colleagues are is not the power to
// change it. The portal axis stays at "holds any portal role" because reps read this
// roster to assign leads, while inviting still needs staff.manage.
app.get("/", async (c) => {
	const auth = c.get("auth");
	const raw = c.req.query("franchise_id");
	const franchiseId = raw == null ? null : Number(raw);
	if (franchiseId != null && !Number.isInteger(franchiseId))
		return c.json({ error: "Invalid franchise_id" }, 400);

	const allowed =
		franchiseId == null
			? authorize(auth, { portal: true })
			: authorize(auth, { capability: "staff.manage", franchiseId });
	if (!allowed) return c.json({ error: "Forbidden" }, 403);

	const { data, error } = await supabase.rpc("list_grants", {
		p_franchise_id: franchiseId,
	});
	if (error) return c.json({ error: error.message }, 500);

	return c.json(data ?? []);
});

app.post("/", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = inviteSchema.safeParse(await c.req.json());
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { email, appUrl, grant } = parsed.data;
	if (!canGrant(auth, grant)) return c.json({ error: "Forbidden" }, 403);

	const { data } = await supabase.rpc("get_user_id_by_email", { user_email: email });
	const existing = data?.[0] as { id: string; email_confirmed_at: string | null } | undefined;

	// Not "does the user exist": generateLink creates the auth.users row at the first
	// invite, so that is always true on a re-invite. Only someone who has never
	// confirmed still has no way in and needs a link — and generateLink reissues one
	// for them, while refusing outright for a user who has (email_exists).
	const needsLink = !existing?.email_confirmed_at;

	let userId = existing?.id;
	let acceptUrl: string | undefined;

	if (needsLink) {
		const { data: link, error: linkErr } = await supabase.auth.admin.generateLink({
			type: "invite",
			email,
		});
		if (linkErr || !link)
			return c.json({ error: linkErr?.message ?? "Failed to generate invite" }, 500);

		userId = link.user.id;
		// Built here rather than using properties.action_link: that link resolves through
		// Supabase and lands the session in a URL fragment, which a server route handler
		// never sees. token_hash is verified server-side by /auth/callback instead.
		acceptUrl = `${appUrl}/auth/callback?token_hash=${link.properties.hashed_token}&type=invite`;
	}

	// The grant is written now, not on acceptance: the row is the invite. An invitee who
	// never accepts holds access they cannot reach without their inbox, which is the same
	// bar the link itself sets.
	const { error } = await applyGrant(userId!, grant);
	if (error) return c.json({ error: error.message }, 500);

	const label = await grantLabel(grant);
	await resend.emails.send({
		from: "Zorgo <noreply@zorgotech.com>",
		to: email,
		subject: acceptUrl ? "You've been invited to Zorgo" : "You've been granted access",
		html: acceptUrl
			? inviteEmailHtml(acceptUrl, label)
			: accessGrantedEmailHtml(appUrl, label),
	});

	return c.json({ ok: true });
});

const revokeSchema = z.object({
	user_id: z.string().uuid(),
	franchise_id: z.number().nullable(),
});

// Rank is read off the stored row, never off the request: the caller says who to revoke,
// the table says what they hold. canGrant then answers it as "could you have handed this
// out?" — the same ceiling in both directions, so a manager cannot strip an owner.
app.delete("/", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = revokeSchema.safeParse(await c.req.json());
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);
	const { user_id, franchise_id } = parsed.data;

	if (user_id === auth.userId)
		return c.json({ error: "You cannot revoke your own access" }, 400);

	const query = supabase.from("permissions").select("role, portal_role").eq("user_id", user_id);
	const { data: row } = await (franchise_id == null
		? query.not("portal_role", "is", null)
		: query.eq("franchise_id", franchise_id).is("portal_role", null)
	).maybeSingle();

	if (!row) return c.json({ error: "No such grant" }, 404);

	const grant =
		franchise_id == null
			? { portal_role: row.portal_role as PortalRole }
			: { franchise_id, role: row.role as FranchiseRole };
	if (!canGrant(auth, grant)) return c.json({ error: "Forbidden" }, 403);

	// A franchise with no owner is a franchise nobody can administer — and nothing else
	// in this flow can put one back, since granting owner needs an owner.
	if (franchise_id != null && row.role === "owner") {
		const { count } = await supabase
			.from("permissions")
			.select("user_id", { count: "exact", head: true })
			.eq("franchise_id", franchise_id)
			.eq("role", "owner");
		if ((count ?? 0) <= 1)
			return c.json({ error: "A franchise must keep at least one owner" }, 400);
	}

	const del = supabase.from("permissions").delete().eq("user_id", user_id);
	const { error } = await (franchise_id == null
		? del.not("portal_role", "is", null)
		: del.eq("franchise_id", franchise_id).is("portal_role", null));
	if (error) return c.json({ error: error.message }, 500);

	return c.json({ ok: true });
});

// ─── Email templates ──────────────────────────────────────────────────────────

function emailShell(body: string): string {
	return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#111111;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);max-width:520px;width:100%;">
        <tr><td style="padding:36px 40px 28px;">
          <p style="margin:0 0 24px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.3);">Zorgo</p>
          ${body}
        </td></tr>
        <tr><td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);">
          <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.2);">If you weren't expecting this, you can ignore it. Sent by <a href="https://zorgotech.com" style="color:rgba(255,255,255,0.3);text-decoration:underline;">Zorgo</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function inviteEmailHtml(actionLink: string, label: string): string {
	return emailShell(`
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">You've been invited</h1>
    <p style="margin:0 0 28px;font-size:14px;color:rgba(255,255,255,0.5);line-height:1.5;">You've been granted <strong style="color:rgba(255,255,255,0.8);">${label}</strong>. Accept below to set up your account.</p>
    <a href="${actionLink}" style="display:inline-block;padding:12px 28px;background:#ffffff;color:#000000;font-size:14px;font-weight:700;border-radius:8px;text-decoration:none;">Accept invite</a>
  `);
}

function accessGrantedEmailHtml(appUrl: string, label: string): string {
	return emailShell(`
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">Access granted</h1>
    <p style="margin:0 0 28px;font-size:14px;color:rgba(255,255,255,0.5);line-height:1.5;">You've been granted <strong style="color:rgba(255,255,255,0.8);">${label}</strong>. Sign in to get started.</p>
    <a href="${appUrl}" style="display:inline-block;padding:12px 28px;background:#ffffff;color:#000000;font-size:14px;font-weight:700;border-radius:8px;text-decoration:none;">Open Zorgo</a>
  `);
}

export default app;
