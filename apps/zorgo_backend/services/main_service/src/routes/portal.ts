import { Hono } from "hono";
import { z } from "zod";
import { authorize } from "@zorgo/universal";
import { supabase, resend, redis } from "../../lib/clients";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const INVITE_TTL = 60 * 60 * 24 * 7; // 7 days

// ─── Users ────────────────────────────────────────────────────────────────────

// Not a path-level guard: /claim-invite is reached by exactly the user who does
// not hold a portal role yet, so gating the whole route would close the door
// this endpoint exists to open.
app.get("/users", async (c) => {
	if (!authorize(c.get("auth"), { portal: true }))
		return c.json({ error: "Forbidden" }, 403);

	const { data: perms } = await supabase
		.from("permissions")
		.select("user_id, portal_role")
		.not("portal_role", "is", null);

	if (!perms?.length) return c.json([]);

	const { data: { users } } = await supabase.auth.admin.listUsers({ perPage: 1000 });
	const userMap = new Map(users.map((u) => [u.id, u]));

	return c.json(
		perms.map((p) => {
			const u = userMap.get(p.user_id);
			return {
				user_id: p.user_id,
				portal_role: p.portal_role,
				email: u?.email ?? null,
				name: (u?.user_metadata?.full_name as string | undefined) ?? null,
				avatar_url: (u?.user_metadata?.avatar_url as string | undefined) ?? null,
			};
		}),
	);
});

// ─── Invite ───────────────────────────────────────────────────────────────────

const inviteSchema = z.object({
	email: z.string().email(),
	role: z.enum(["admin", "rep"]),
	portalUrl: z.string().url(),
});

app.post("/invite", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const { data: perm } = await supabase
		.from("permissions")
		.select("portal_role")
		.eq("user_id", auth.userId)
		.eq("portal_role", "admin")
		.maybeSingle();
	if (!perm) return c.json({ error: "Forbidden" }, 403);

	const parsed = inviteSchema.safeParse(await c.req.json());
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { email, role, portalUrl } = parsed.data;

	// Look up existing Supabase user by email
	const { data: existingId } = await supabase.rpc("get_user_id_by_email", { user_email: email });

	if (existingId) {
		// User already exists — assign role directly
		await supabase.from("permissions").delete().eq("user_id", existingId).not("portal_role", "is", null);
		const { error: insertErr } = await supabase.from("permissions").insert({ user_id: existingId, portal_role: role });
		if (insertErr) return c.json({ error: insertErr.message }, 500);

		await resend.emails.send({
			from: "Zorgo <noreply@zorgotech.com>",
			to: email,
			subject: "You've been granted Zorgo portal access",
			html: accessGrantedEmailHtml(portalUrl, role),
		});

		return c.json({ ok: true });
	}

	// New user — generate invite link and store role in Redis
	const { data: link, error: linkErr } = await supabase.auth.admin.generateLink({
		type: "invite",
		email,
		options: { redirectTo: `${portalUrl}/auth/callback` },
	});
	if (linkErr || !link) return c.json({ error: linkErr?.message ?? "Failed to generate invite" }, 500);

	await redis.set(`invite:${link.user.id}`, role, { ex: INVITE_TTL });

	await resend.emails.send({
		from: "Zorgo <noreply@zorgotech.com>",
		to: email,
		subject: "You've been invited to the Zorgo Portal",
		html: inviteEmailHtml(link.properties.action_link, role),
	});

	return c.json({ ok: true });
});

// ─── Claim invite ─────────────────────────────────────────────────────────────

app.post("/claim-invite", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const role = await redis.get<string>(`invite:${auth.userId}`);
	if (!role) return c.json({ role: null });

	await supabase.from("permissions").delete().eq("user_id", auth.userId).not("portal_role", "is", null);
	const { error } = await supabase.from("permissions").insert({ user_id: auth.userId, portal_role: role });
	if (error) return c.json({ error: error.message }, 500);

	await redis.del(`invite:${auth.userId}`);
	return c.json({ role });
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
          <p style="margin:0 0 24px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.3);">Zorgo Portal</p>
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

function inviteEmailHtml(actionLink: string, role: string): string {
	const roleLabel = role === "admin" ? "Admin" : "Rep";
	return emailShell(`
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">You've been invited</h1>
    <p style="margin:0 0 28px;font-size:14px;color:rgba(255,255,255,0.5);line-height:1.5;">You've been granted <strong style="color:rgba(255,255,255,0.8);">${roleLabel}</strong> access to the Zorgo portal. Accept below to set up your account.</p>
    <a href="${actionLink}" style="display:inline-block;padding:12px 28px;background:#ffffff;color:#000000;font-size:14px;font-weight:700;border-radius:8px;text-decoration:none;">Accept invite</a>
  `);
}

function accessGrantedEmailHtml(portalUrl: string, role: string): string {
	const roleLabel = role === "admin" ? "Admin" : "Rep";
	return emailShell(`
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">Portal access granted</h1>
    <p style="margin:0 0 28px;font-size:14px;color:rgba(255,255,255,0.5);line-height:1.5;">You've been granted <strong style="color:rgba(255,255,255,0.8);">${roleLabel}</strong> access to the Zorgo portal. Sign in to get started.</p>
    <a href="${portalUrl}" style="display:inline-block;padding:12px 28px;background:#ffffff;color:#000000;font-size:14px;font-weight:700;border-radius:8px;text-decoration:none;">Open portal</a>
  `);
}

export default app;
