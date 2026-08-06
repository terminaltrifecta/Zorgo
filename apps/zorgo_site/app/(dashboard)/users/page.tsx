"use client";
import { useCallback, useEffect, useState } from "react";
import User from "lucide-react/icons/user";
import { LocationStore, useModalStore } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { useAccess } from "@zorgo/universal/hooks/useAccess";
import { type UserGrant } from "@zorgo/universal/capabilities";
import { UserList } from "@zorgo/universal/components";
import { openConfirmationModal } from "@/components/ModalMounter";

// share between pages
function PageHeader({
    title,
    description,
    icon,
}: {
    title: string,
    description: string,
    icon: React.ReactNode,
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
        </div>
    )
}

export default function UsersPage() {
    const locations = LocationStore((state) => state.locations);
    const { user, franchiseId, canGrant } = useAccess();

    const [users, setUsers] = useState<UserGrant[]>([]);
    const [loading, setLoading] = useState(true);

    const loadUsers = useCallback(() => {
        if (franchiseId == null) return;
        setLoading(true);
        apiFetch(`/invites?franchise_id=${franchiseId}`)
            .then((res) => res.json() as Promise<UserGrant[]>)
            .then((data) => setUsers(data ?? []))
            .finally(() => setLoading(false));
    }, [franchiseId]);

    useEffect(loadUsers, [loadUsers]);

    // Asked with the endpoint's own predicate, so an unusable checkbox never appears.
    const canActOn = (target: UserGrant) =>
        target.user_id !== user?.id &&
        target.role != null &&
        franchiseId != null &&
        canGrant({ franchise_id: franchiseId, role: target.role });

    async function applyAll(
        targets: UserGrant[],
        run: (user: UserGrant) => Promise<Response>,
        failure: string,
    ) {
        const results = await Promise.all(targets.map(run));
        const failed = results.filter((res) => !res.ok).length;
        if (failed) alert(`${failure} for ${failed} of ${results.length} users.`);
        loadUsers();
    }

    // Re-granting replaces the row, so the existing location scope has to be resent or a
    // role change would silently widen everyone to all locations.
    const changeRole = (targets: UserGrant[], role: string) =>
        applyAll(
            targets,
            (user) =>
                apiFetch("/invites", {
                    method: "POST",
                    body: JSON.stringify({
                        email: user.email,
                        appUrl: window.location.origin,
                        grant: {
                            franchise_id: franchiseId,
                            role,
                            ...(user.location_ids?.length && {
                                location_ids: user.location_ids,
                            }),
                        },
                    }),
                }),
            "Role change failed",
        );

    // Settles when the modal leaves the stack, not on the reject handler: a backdrop or
    // Escape dismissal closes it without calling either handler, and a promise the list
    // is awaiting would hang there.
    const revoke = (targets: UserGrant[]) =>
        new Promise<void>((done) => {
            const stop = useModalStore.subscribe((state) => {
                if (state.stack.length === 0) {
                    stop();
                    done();
                }
            });
            openConfirmationModal({
                header: `Revoke access for ${targets.length} ${targets.length === 1 ? "user" : "users"}?`,
                description:
                    "They lose access to this franchise immediately. You can invite them again later.",
                confirm: {
                    text: "Revoke access",
                    variant: "destructive",
                    handle: () =>
                        applyAll(
                            targets,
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
        });

    return (
        <div className="flex flex-col gap-16 text-white">
            <PageHeader
                title="Manage Users"
                description="Who can reach this franchise, and how far."
                icon={<User className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />}
            />

            <UserList
                users={users}
                loading={loading || franchiseId == null}
                empty="No one has access yet. Invite someone to get started."
                locations={locations.filter(
                    (loc) => loc.franchise_id === franchiseId && loc.location_id !== 0,
                )}
                canActOn={canActOn}
                onInvite={() => { }}
                onChangeRole={changeRole}
                onRevoke={revoke}
            />
        </div>
    );
}
