"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Repeat } from "lucide-react";
import {
	AuthStore,
	inviteState,
	useModalStore,
	type Capability,
	type CapabilityOverrides,
	type FranchiseRole,
	type Location,
	type UserGrant,
} from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import { LocationField, OverridesField, RoleField, Section } from "./accessFields";

export interface ManageUserModalProps {
	user: UserGrant;
	locations?: Location[];
	canGrantRole?: (role: FranchiseRole) => boolean;
	canGrantCapability?: (capability: Capability) => boolean;
	onSave?: (draft: {
		role: FranchiseRole;
		location_ids: number[] | null;
		overrides: CapabilityOverrides;
	}) => Promise<unknown>;
	onRevoke?: () => void;
}

/**
 * One modal, two faces. Someone else's grant is a thing you administer; your own is an
 * account, and changing what it may do is never yours to do — the invite routes refuse
 * it. Which face shows is read off the session rather than passed in, so no caller can
 * wire up the wrong one.
 */
export function ManageUserModal(props: ManageUserModalProps) {
	const selfId = AuthStore((state) => state.user?.id);
	return selfId === props.user.user_id ? (
		<ProfilePanel />
	) : (
		<AccessPanel {...props} />
	);
}

function ProfilePanel() {
	const router = useRouter();
	const user = AuthStore((state) => state.user);
	const signOut = AuthStore((state) => state.signOut);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
	const close = useModalStore((state) => state.close);
	const goBack = useModalStore((state) => state.goBack);

	const name = user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? null;

	const signOutAndGoHome = async () => {
		close();
		await signOut();
		router.push("/");
	};

	return (
		<ModalBase
			title={name ?? user?.email ?? "Your account"}
			description={name ? (user?.email ?? "") : "Your account and how you sign in."}
			saveLabel="Close"
			onSave={goBack}
		>
			<div className="no-scrollbar flex flex-1 flex-col gap-8 overflow-y-auto pt-4">
				<Section title="Account" description="The Google account this session is signed in with.">
					<div className="overflow-hidden rounded-xl border border-white/10">
						<button
							type="button"
							onClick={() => signInWithGoogle({ forceAccountReselection: true })}
							className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
						>
							<Repeat className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
							<span className="flex min-w-0 flex-col gap-0.5">
								<span className="text-sm text-white">Switch account</span>
								<span className="text-xs text-white/50">
									Pick a different Google account to sign in with.
								</span>
							</span>
						</button>

						<button
							type="button"
							onClick={signOutAndGoHome}
							className="flex w-full items-center gap-3 border-t border-white/10 px-4 py-3 text-left transition-colors hover:bg-red-500/10"
						>
							<LogOut className="h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
							<span className="flex min-w-0 flex-col gap-0.5">
								<span className="text-sm text-red-300">Log out</span>
								<span className="text-xs text-white/50">
									Ends this session and returns you to the home page.
								</span>
							</span>
						</button>
					</div>
				</Section>
			</div>
		</ModalBase>
	);
}

interface Draft {
	role: FranchiseRole;
	locationIds: number[] | null;
	overrides: CapabilityOverrides;
}

// Compared rather than deep-equalled: array order and absent-vs-empty are both noise
// here, and an unsaved-changes prompt that fires on noise trains people to dismiss it.
const fingerprint = (draft: Draft) =>
	JSON.stringify({
		role: draft.role,
		locations: draft.locationIds ? [...draft.locationIds].sort((a, b) => a - b) : null,
		grant: [...(draft.overrides.grant ?? [])].sort(),
		revoke: [...(draft.overrides.revoke ?? [])].sort(),
	});

const STATE_NOTE: Record<string, string> = {
	pending: "Invited — they haven't accepted yet.",
	expired: "Their invite link expired. Saving sends a fresh one.",
};

function AccessPanel({
	user,
	locations = [],
	canGrantRole,
	canGrantCapability,
	onSave,
	onRevoke,
}: ManageUserModalProps) {
	const goBack = useModalStore((state) => state.goBack);

	const [initial] = useState<Draft>({
		role: user.role ?? "staff",
		locationIds: user.location_ids?.length ? user.location_ids : null,
		overrides: user.overrides ?? {},
	});
	const [draft, setDraft] = useState(initial);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const dirty = fingerprint(draft) !== fingerprint(initial);
	useUnsavedGuard(dirty);

	const incomplete = draft.locationIds?.length === 0;

	const save = async () => {
		if (saving || !onSave) return;
		setSaving(true);
		setError(null);
		try {
			await onSave({
				role: draft.role,
				location_ids: draft.locationIds,
				overrides: draft.overrides,
			});
			goBack();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Couldn't save changes.");
		} finally {
			setSaving(false);
		}
	};

	return (
		<ModalBase
			title={user.name ?? user.email ?? "This user"}
			description={
				STATE_NOTE[inviteState(user)] ??
				(user.name ? (user.email ?? "") : "Role, reach, and what they can do.")
			}
			saveLabel={saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
			saveDisabled={!dirty || incomplete || saving}
			onSave={save}
			onDelete={onRevoke}
		>
			<div className="no-scrollbar flex flex-1 flex-col gap-8 overflow-y-auto pt-4">
				<Section
					title="Role"
					description="Sets the baseline. Everything below is measured against it."
				>
					<RoleField
						value={draft.role}
						onChange={(role) => setDraft({ ...draft, role })}
						canGrantRole={canGrantRole}
					/>
				</Section>

				<Section title="Where they work" description="Which locations this grant reaches.">
					<LocationField
						value={draft.locationIds}
						onChange={(locationIds) => setDraft({ ...draft, locationIds })}
						locations={locations}
					/>
				</Section>

				<OverridesField
					role={draft.role}
					value={draft.overrides}
					onChange={(overrides) => setDraft({ ...draft, overrides })}
					canGrantCapability={canGrantCapability}
				/>

				{error ? (
					<p role="alert" className="text-sm text-red-300">
						{error}
					</p>
				) : null}
			</div>
		</ModalBase>
	);
}
