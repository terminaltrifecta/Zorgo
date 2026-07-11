import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { SUPABASE_URL } from "@zorgo/universal/constants";

export async function POST(request: NextRequest) {
    const { email, role } = await request.json() as { email?: string; role?: string };

    if (!email || !role || (role !== "admin" && role !== "rep")) {
        return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
        return NextResponse.json({ error: "Service key not configured" }, { status: 500 });
    }

    const adminClient = createClient(SUPABASE_URL, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    // Invite the user — creates an account if they don't have one
    const { data: invited, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email);
    if (inviteError) {
        return NextResponse.json({ error: inviteError.message }, { status: 400 });
    }

    const userId = invited.user.id;

    // Upsert their portal_role in permissions
    const { error: upsertError } = await adminClient
        .from("permissions")
        .upsert({ user_id: userId, portal_role: role }, { onConflict: "user_id" });

    if (upsertError) {
        return NextResponse.json({ error: upsertError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
}
