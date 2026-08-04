"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import User from "lucide-react/icons/user";
import { AuthStore, LocationStore, getLocationDisplayName } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { FRANCHISE_ROLES, type UserGrant } from "@zorgo/universal/capabilities";
import { UserList } from "@zorgo/universal/components";
import { openConfirmationModal } from "@/components/ModalMounter";
import { Button } from "@headlessui/react";
import { Plus } from "lucide-react";

const FILTER_CLASS =
    "rounded-full border border-faintWhite bg-primaryBg px-5 py-3 outline-none placeholder:text-white/40 focus:border-white/70 transition-colors";

// share between pages
function PageHeader({
    title,
    description,
    icon,
    buttonLabel,
    buttonIcon,
    buttonOnClick
}: {
    title: string,
    description: string,
    icon: React.ReactNode
    buttonLabel: string,
    buttonIcon: React.ReactNode,
    buttonOnClick: () => void
}) {
    return (
        <div className="flex justify-between flex-col lg:flex-row gap-4">
            <div className="flex flex-col gap-2">
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                    {icon}
                    {title}
                </div>
                <div className="text-white/60">
                    {description}
                </div>
            </div>

            <Button
                onClick={buttonOnClick}
                className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
            >
                {buttonIcon}
                <div>{buttonLabel}</div>
            </Button>
        </div>
    )
}

export default function UsersPage() {
    const franchiseId = LocationStore((state) => state.franchiseId);
    const locations = LocationStore((state) => state.locations);
    const access = AuthStore((state) => state.access);
    const currentUserId = AuthStore((state) => state.user)?.id;

    const [users, setUsers] = useState<UserGrant[]>([]);
    const [loading, setLoading] = useState(true);

    const [query, setQuery] = useState("");
    const [role, setRole] = useState("");
    const [locationId, setLocationId] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);

    const loadUsers = useCallback(() => {
        if (franchiseId == null) return;
        setLoading(true);
        apiFetch(`/invites?franchise_id=${franchiseId}`)
            .then((res) => res.json() as Promise<UserGrant[]>)
            .then((data) => setUsers(data ?? []))
            .finally(() => setLoading(false));
    }, [franchiseId]);

    useEffect(loadUsers, [loadUsers]);

    const franchiseLocations = locations.filter(
        (loc) => loc.franchise_id === franchiseId && loc.location_id !== 0,
    );

    const visibleUsers = useMemo(() => {
        const search = query.trim().toLowerCase();
        return users.filter((user) => {
            if (role && user.role !== role) return false;
            // A grant with no location_ids reaches every location, so it survives
            // any location filter rather than being narrowed out.
            if (locationId) {
                const ids = user.location_ids;
                if (ids?.length && !ids.includes(Number(locationId))) return false;
            }
            if (!search) return true;
            return [user.name, user.email, user.role]
                .some((field) => field?.toLowerCase().includes(search));
        });
    }, [users, query, role, locationId]);

    // Nobody hands out more than they hold — the same rank ceiling the invite endpoint
    // enforces, mirrored here so an unusable checkbox never appears. A portal admin holds
    // no franchise role and is capped by nothing.
    const callerRole = franchiseId == null ? null : access?.franchises?.[franchiseId]?.role;
    const canActOn = (user: UserGrant) =>
        user.user_id !== currentUserId &&
        (!callerRole ||
            !user.role ||
            FRANCHISE_ROLES.indexOf(user.role) >= FRANCHISE_ROLES.indexOf(callerRole));

    // Selection is scoped to what the filters show. Narrowing the list drops the rows it
    // hides, so an action never reaches someone the operator can no longer see.
    const selectedVisible = selected.filter((id) =>
        visibleUsers.some((user) => user.user_id === id && canActOn(user)),
    );
    const selectedUsers = visibleUsers.filter((user) =>
        selectedVisible.includes(user.user_id),
    );

    async function applyToSelected(
        run: (user: UserGrant) => Promise<Response>,
        failure: string,
    ) {
        setBusy(true);
        try {
            const results = await Promise.all(selectedUsers.map(run));
            const failed = results.filter((res) => !res.ok).length;
            if (failed) alert(`${failure} for ${failed} of ${results.length} users.`);
            setSelected([]);
            loadUsers();
        } finally {
            setBusy(false);
        }
    }

    // Re-granting replaces the row, so the existing location scope has to be resent or a
    // role change would silently widen everyone to all locations.
    const changeRole = (next: string) =>
        applyToSelected(
            (user) =>
                apiFetch("/invites", {
                    method: "POST",
                    body: JSON.stringify({
                        email: user.email,
                        appUrl: window.location.origin,
                        grant: {
                            franchise_id: franchiseId,
                            role: next,
                            ...(user.location_ids?.length && {
                                location_ids: user.location_ids,
                            }),
                        },
                    }),
                }),
            "Role change failed",
        );

    const revoke = () =>
        openConfirmationModal({
            header: `Revoke access for ${selectedUsers.length} ${selectedUsers.length === 1 ? "user" : "users"}?`,
            description:
                "They lose access to this franchise immediately. You can invite them again later.",
            confirm: {
                text: "Revoke access",
                variant: "destructive",
                handle: () =>
                    applyToSelected(
                        (user) =>
                            apiFetch("/invites", {
                                method: "DELETE",
                                body: JSON.stringify({
                                    user_id: user.user_id,
                                    franchise_id: franchiseId,
                                }),
                            }),
                        "Revoke failed",
                    ),
            },
            reject: {},
        });

    return (
        <div className="flex flex-col gap-16 text-white">
            <PageHeader
                title="Manage Users"
                description="Who can reach this franchise, and how far."
                icon={<User className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />}
                buttonLabel="Invite"
                buttonIcon={<Plus strokeWidth={3} className="h-5 w-5" />}
                buttonOnClick={() => { }}
            />

            <UserList
                users={visibleUsers}
                loading={loading || franchiseId == null}
                empty={
                    users.length === 0
                        ? "No one has access yet. Invite someone to get started."
                        : "No users match these filters."
                }
                selection={{
                    selected: selectedVisible,
                    onChange: setSelected,
                    selectable: canActOn,
                }}
                filters={
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search by name, email, or role…"
                            className={`${FILTER_CLASS} w-full sm:w-[280px]`}
                        />
                        <select
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                            className={FILTER_CLASS}
                        >
                            <option value="">All roles</option>
                            {FRANCHISE_ROLES.map((r) => (
                                <option key={r} value={r} className="capitalize">
                                    {r}
                                </option>
                            ))}
                        </select>
                        <select
                            value={locationId}
                            onChange={(e) => setLocationId(e.target.value)}
                            className={FILTER_CLASS}
                        >
                            <option value="">All locations</option>
                            {franchiseLocations.map((loc) => (
                                <option key={loc.location_id} value={loc.location_id}>
                                    {getLocationDisplayName(loc)}
                                </option>
                            ))}
                        </select>
                    </div>
                }
                bulkActions={
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <span className="text-sm text-white/60 sm:flex-1">
                            {selectedVisible.length} selected
                        </span>
                        <select
                            value=""
                            disabled={busy}
                            onChange={(e) => e.target.value && changeRole(e.target.value)}
                            className={`${FILTER_CLASS} disabled:opacity-50`}
                        >
                            <option value="">Change role…</option>
                            {FRANCHISE_ROLES.map((r) => (
                                <option key={r} value={r} className="capitalize">
                                    {r}
                                </option>
                            ))}
                        </select>
                        <Button
                            onClick={revoke}
                            disabled={busy}
                            className="rounded-full border border-red-400/30 px-5 py-3 font-semibold text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                        >
                            Revoke access
                        </Button>
                        <Button
                            onClick={() => setSelected([])}
                            className="rounded-full px-5 py-3 text-white/60 transition-colors hover:text-white"
                        >
                            Clear
                        </Button>
                    </div>
                }
            />
        </div>
    );
}
