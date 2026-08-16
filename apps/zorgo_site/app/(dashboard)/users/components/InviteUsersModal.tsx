"use client";

import { useState } from "react";
import { Xmark } from "iconoir-react";
import {
	useModalStore,
	type FranchiseRole,
	type Location,
} from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import { LocationField, RoleField, Section } from "./accessFields";

export interface InviteUsersModalProps {
	locations: Location[];
	canGrantRole?: (role: FranchiseRole) => boolean;
	onSave: (invite: {
		emails: string[];
		role: FranchiseRole;
		location_ids: number[] | null;
	}) => Promise<unknown>;
}

// Anything a person can type or paste as a separator. Whitespace covers a pasted column
// out of a spreadsheet, which is the way most of these arrive.
const SEPARATORS = /[\s,;]+/;

// Deliberately loose: this catches the typo, the server owns the real answer.
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export function InviteUsersModal({
	locations,
	canGrantRole,
	onSave,
}: InviteUsersModalProps) {
	const goBack = useModalStore((state) => state.goBack);

	const [emails, setEmails] = useState<string[]>([]);
	const [draft, setDraft] = useState("");
	const [role, setRole] = useState<FranchiseRole>("staff");
	const [locationIds, setLocationIds] = useState<number[] | null>(null);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useUnsavedGuard(emails.length > 0 || draft.trim().length > 0);

	const add = (values: string[]) =>
		setEmails((current) => [
			...new Set([...current, ...values.map((v) => v.trim().toLowerCase()).filter(Boolean)]),
		]);

	// One path for typing, pasting, and pressing Enter: whatever arrives is split on its
	// separators and only the unterminated tail stays in the field.
	const consume = (value: string) => {
		if (!SEPARATORS.test(value)) return setDraft(value);
		const parts = value.split(SEPARATORS);
		setDraft(parts.pop() ?? "");
		add(parts);
	};

	const commit = () => {
		add([draft]);
		setDraft("");
	};

	const valid = emails.filter(isEmail);
	const invalid = emails.length - valid.length;
	const incomplete = locationIds?.length === 0;

	const send = async () => {
		if (sending) return;
		setSending(true);
		setError(null);
		try {
			await onSave({ emails: valid, role, location_ids: locationIds });
			goBack();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Couldn't send the invites.");
		} finally {
			setSending(false);
		}
	};

	return (
		<ModalBase
			title="Invite people"
			description="Everyone here gets the same role and the same reach."
			saveLabel={
				sending
					? "Sending…"
					: valid.length === 0
						? "Send invites"
						: `Send ${valid.length} ${valid.length === 1 ? "invite" : "invites"}`
			}
			saveDisabled={valid.length === 0 || invalid > 0 || incomplete || sending}
			onSave={send}
		>
			<div className="no-scrollbar flex flex-1 flex-col gap-8 overflow-y-auto pt-4">
				<Section
					title="Who"
					description="Add one at a time, or paste a whole list."
					aside={
						emails.length > 0 ? (
							<>
								{valid.length} ready
								{invalid > 0 ? (
									<span className="text-amber-300/80"> · {invalid} to fix</span>
								) : null}
							</>
						) : null
					}
				>
					<div className="rounded-xl border border-white/10 transition-colors focus-within:border-white/30">
						<input
							value={draft}
							onChange={(e) => consume(e.target.value)}
							onBlur={commit}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									commit();
								}
								if (e.key === "Backspace" && draft === "")
									setEmails((current) => current.slice(0, -1));
							}}
							placeholder="name@restaurant.com"
							className="w-full bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/30"
						/>

						{emails.length > 0 && (
							<ul className="max-h-56 overflow-y-auto border-t border-white/10">
								{emails.map((email) => {
									const ok = isEmail(email);
									return (
										<li
											key={email}
											className="group flex items-center gap-3 px-4 py-2 transition-colors hover:bg-white/5"
										>
											<span
												className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs uppercase ${
													ok ? "bg-white/10 text-white/60" : "bg-amber-400/10 text-amber-300"
												}`}
											>
												{email.slice(0, 1)}
											</span>
											<span
												className={`truncate text-sm ${ok ? "text-white/80" : "text-amber-300"}`}
											>
												{email}
											</span>
											{!ok && (
												<span className="shrink-0 text-xs text-amber-300/70">
													Not an email address
												</span>
											)}
											<button
												type="button"
												aria-label={`Remove ${email}`}
												onClick={() =>
													setEmails((current) => current.filter((e) => e !== email))
												}
												className="ml-auto shrink-0 rounded-md p-1 text-white/30 opacity-0 transition-opacity hover:bg-white/10 hover:text-white focus:opacity-100 group-hover:opacity-100"
											>
												<Xmark className="h-4 w-4" />
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</Section>

				<Section title="Invite as" description="What everyone on the list starts with.">
					<RoleField value={role} onChange={setRole} canGrantRole={canGrantRole} />
				</Section>

				<Section title="Where they work" description="Which locations the invite reaches.">
					<LocationField
						value={locationIds}
						onChange={setLocationIds}
						locations={locations}
					/>
				</Section>

				{error ? (
					<p role="alert" className="text-sm text-red-300">
						{error}
					</p>
				) : null}
			</div>
		</ModalBase>
	);
}
