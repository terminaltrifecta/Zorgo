"use client";
import { useCallback, useEffect, useState } from "react";
import User from "lucide-react/icons/user";
import { LocationStore, useModalStore } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { useAccess } from "@zorgo/universal/hooks/useAccess";
import { type FranchiseRole, type UserGrant } from "@zorgo/universal/capabilities";
import { UserList } from "@zorgo/universal/components";
import {
    openConfirmationModal,
    openInviteUsersModal,
    openManageUserModal,
} from "@/components/ModalMounter";
import { saveGrant, updateGrant, type GrantChanges } from "@/utils/access";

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
    const { user, franchiseId, canGrant, can } = useAccess();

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

    // UserList offers whichever ladder it was given, so the role arrives as a string.
    const changeRole = (targets: UserGrant[], role: string) =>
        applyAll(
            targets,
            (user) =>
                updateGrant(user.user_id, franchiseId!, { role: role as FranchiseRole }),
            "Role change failed",
        );

    const saveUser = async (target: UserGrant, draft: GrantChanges) => {
        await saveGrant(target.user_id, franchiseId!, draft);
        loadUsers();
    };

    const sendInvites = async (invite: {
        emails: string[];
        role: FranchiseRole;
        location_ids: number[] | null;
    }) => {
        const results = await Promise.all(
            invite.emails.map((email) =>
                apiFetch("/invites", {
                    method: "POST",
                    body: JSON.stringify({
                        email,
                        appUrl: window.location.origin,
                        grant: {
                            franchise_id: franchiseId,
                            role: invite.role,
                            ...(invite.location_ids && { location_ids: invite.location_ids }),
                        },
                    }),
                }),
            ),
        );

        loadUsers();

        // Named, not counted: the ones that failed are the ones still worth retyping.
        const failed = invite.emails.filter((_, i) => !results[i]!.ok);
        if (failed.length)
            throw new Error(`Couldn't invite ${failed.join(", ")}. Everyone else was sent.`);
    };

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
                    // Clears the stack rather than stepping back one, so revoking from
                    // inside the manage modal does not return to a user who is now gone.
                    // Cancelling still steps back, which is where you were.
                    dismissMode: "close",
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

    const franchiseLocations = locations.filter(
        (loc) => loc.franchise_id === franchiseId && loc.location_id !== 0,
    );

    const canGrantRole = (role: FranchiseRole) =>
        franchiseId != null && canGrant({ franchise_id: franchiseId, role });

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
                locations={franchiseLocations}
                canActOn={canActOn}
                onInvite={() =>
                    openInviteUsersModal({
                        locations: franchiseLocations,
                        canGrantRole,
                        onSave: sendInvites,
                    })
                }
                onManage={(target) =>
                    openManageUserModal({
                        user: target,
                        locations: franchiseLocations,
                        canGrantRole,
                        canGrantCapability: can,
                        onSave: (draft) => saveUser(target, draft),
                        onRevoke: () => revoke([target]),
                    })
                }
                onChangeRole={changeRole}
                onRevoke={revoke}
            />
        </div>
    );
}
