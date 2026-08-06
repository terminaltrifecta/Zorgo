"use client";

import { useEffect, useState } from "react";
import { Settings } from "iconoir-react";
import { apiFetch } from "@zorgo/universal/utils/api";
import { PORTAL_ROLES, type UserGrant } from "@zorgo/universal/capabilities";
import { UserList } from "@zorgo/universal/components";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";

export default function SettingsPage() {
    const [users, setUsers] = useState<UserGrant[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<"admin" | "rep">("rep");
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

    async function loadUsers() {
        setLoadingUsers(true);
        try {
            const res = await apiFetch("/invites");
            const data = await res.json() as UserGrant[];
            setUsers(data ?? []);
        } finally {
            setLoadingUsers(false);
        }
    }

    useEffect(() => { loadUsers(); }, []);

    async function handleInvite(e: React.FormEvent) {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await apiFetch("/invites", {
                method: "POST",
                body: JSON.stringify({
                    email,
                    appUrl: window.location.origin,
                    grant: { portal_role: role },
                }),
            });
            const json = await res.json() as { ok?: boolean; error?: string };
            if (!res.ok) {
                setFeedback({ ok: false, msg: json.error ?? "Something went wrong." });
            } else {
                setFeedback({ ok: true, msg: `Invite sent to ${email}.` });
                setEmail("");
                loadUsers();
            }
        } catch {
            setFeedback({ ok: false, msg: "Network error." });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Page>
            <PageHeader
                title="Settings"
                description="Manage portal access and invite team members."
                icon={<Settings className="h-8 w-8 sm:h-10 sm:w-10" />}
            />

            {/* Invite form */}
            <section className="flex flex-col gap-4">
                <h2 className="text-base font-semibold text-white">Invite user</h2>
                <form onSubmit={handleInvite} className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-white/60" htmlFor="invite-email">
                            Email
                        </label>
                        <input
                            id="invite-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-64 rounded-lg border border-white/10 bg-lighterBg px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/20"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-white/60" htmlFor="invite-role">
                            Role
                        </label>
                        <select
                            id="invite-role"
                            value={role}
                            onChange={(e) => setRole(e.target.value as "admin" | "rep")}
                            className="rounded-lg border border-white/10 bg-lighterBg px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/20"
                        >
                            <option value="rep">Rep</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/15 disabled:opacity-40"
                    >
                        {submitting ? "Sending…" : "Send invite"}
                    </button>
                </form>
                {feedback && (
                    <p className={`text-sm ${feedback.ok ? "text-green-400" : "text-red-400"}`}>
                        {feedback.msg}
                    </p>
                )}
            </section>

            {/* Users table */}
            <section className="flex flex-col gap-4">
                <h2 className="text-base font-semibold text-white">Portal users</h2>
                <UserList
                    users={users}
                    loading={loadingUsers}
                    empty="No portal users yet."
                    roles={PORTAL_ROLES}
                />
            </section>
        </Page>
    );
}
