"use client";

import { useEffect, useState } from "react";
import { Settings } from "iconoir-react";
import { apiFetch } from "@zorgo/universal/utils/api";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";

type PortalUser = {
    user_id: string;
    portal_role: string;
    email: string | null;
    name: string | null;
    avatar_url: string | null;
};

export default function SettingsPage() {
    const [users, setUsers] = useState<PortalUser[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<"admin" | "rep">("rep");
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

    async function loadUsers() {
        setLoadingUsers(true);
        try {
            const res = await apiFetch("/portal/users");
            const data = await res.json() as PortalUser[];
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
            const res = await apiFetch("/portal/invite", {
                method: "POST",
                body: JSON.stringify({ email, role, portalUrl: window.location.origin }),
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
                <div className="rounded-2xl border border-white/10 bg-lighterBg overflow-hidden">
                    {loadingUsers && <p className="p-6 text-sm text-white/40">Loading…</p>}
                    {!loadingUsers && users.length === 0 && (
                        <p className="p-6 text-sm text-white/40">No portal users yet.</p>
                    )}
                    {!loadingUsers && users.length > 0 && (
                        <ul className="divide-y divide-white/5">
                            {users.map((u) => (
                                <li key={u.user_id} className="flex items-center justify-between gap-4 px-5 py-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        {u.avatar_url ? (
                                            <img src={u.avatar_url} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full flex-shrink-0" />
                                        ) : (
                                            <div className="h-7 w-7 rounded-full bg-white/10 flex-shrink-0" />
                                        )}
                                        <div className="flex flex-col min-w-0">
                                            {u.name && <span className="text-sm text-white truncate">{u.name}</span>}
                                            <span className="text-xs text-white/50 truncate">{u.email ?? u.user_id}</span>
                                        </div>
                                    </div>
                                    <RoleBadge role={u.portal_role} />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </section>
        </Page>
    );
}

function RoleBadge({ role }: { role: string }) {
    const styles =
        role === "admin"
            ? "bg-purple-500/15 text-purple-300"
            : "bg-white/10 text-white/60";
    return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${styles}`}>
            {role}
        </span>
    );
}
