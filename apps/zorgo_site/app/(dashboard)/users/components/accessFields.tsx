"use client";

import { twMerge } from "tailwind-merge";
import {
	CAPABILITIES,
	FRANCHISE_ROLES,
	ROLE_CAPABILITIES,
	getLocationDisplayName,
	isPageCapability,
	resolveCapabilities,
	type Capability,
	type CapabilityOverrides,
	type FranchiseRole,
	type Location,
} from "@zorgo";
import ToggleRow from "@/components/ToggleRow";

// Product copy, not policy — ROLE_CAPABILITIES is the policy. Local until the dev portal
// needs the same picker for PORTAL_ROLES.
const ROLE_BLURB: Record<FranchiseRole, string> = {
	owner: "Everything a franchise can do, including who else gets in.",
	manager: "Runs service — refunds, menu, promotions, and staff.",
	staff: "Day to day: takes orders, sees the floor.",
};

// The franchise ceiling. Nothing above owner is offerable on this axis, so the override
// list is derived from owner's set rather than a second list that could drift from it.
const FRANCHISE_CEILING: Capability[] =
	ROLE_CAPABILITIES.owner === "*" ? [...CAPABILITIES] : ROLE_CAPABILITIES.owner;

const PAGE_CAPABILITIES = FRANCHISE_CEILING.filter(isPageCapability);
const ACTION_GROUPS = FRANCHISE_CEILING.filter((c) => !isPageCapability(c)).reduce<
	Record<string, Capability[]>
>((groups, capability) => {
	const area = capability.split(".")[0]!;
	(groups[area] ??= []).push(capability);
	return groups;
}, {});

// "ztech.page.ingredient-inventory" → "Ingredient inventory". The last segment is the
// only part that isn't already said by the group it sits under.
const label = (value: string) => {
	const words = value.split(".").pop()!.replace(/[-_]/g, " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
};

export function Section({
	title,
	description,
	aside,
	children,
}: {
	title: string;
	description?: string;
	aside?: React.ReactNode;
	children: React.ReactNode;
}) {
	return (
		<section className="flex flex-col gap-3">
			<div className="flex items-start gap-4">
				<div className="flex min-w-0 flex-col gap-1">
					<h3 className="text-base font-semibold text-white">{title}</h3>
					{description ? (
						<p className="text-sm text-white/50">{description}</p>
					) : null}
				</div>
				{aside ? (
					<div className="ml-auto shrink-0 pt-1 text-xs text-white/40">{aside}</div>
				) : null}
			</div>
			{children}
		</section>
	);
}

export function RoleField({
	value,
	onChange,
	canGrantRole,
}: {
	value: FranchiseRole;
	onChange: (role: FranchiseRole) => void;
	/** Roles the caller outranks. The rest render disabled rather than failing on save. */
	canGrantRole?: (role: FranchiseRole) => boolean;
}) {
	return (
		<div className="overflow-hidden rounded-xl border border-white/10">
			{FRANCHISE_ROLES.map((role) => {
				const allowed = canGrantRole?.(role) ?? true;
				const selected = role === value;

				return (
					<button
						key={role}
						type="button"
						disabled={!allowed}
						onClick={() => onChange(role)}
						className={twMerge(
							"flex w-full items-center gap-3 border-t border-white/10 px-4 py-3 text-left transition-colors first:border-t-0",
							selected ? "bg-white/10" : "hover:bg-white/5",
							!allowed && "cursor-not-allowed opacity-40 hover:bg-transparent",
						)}
					>
						<span
							className={twMerge(
								"flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
								selected ? "border-white" : "border-white/30",
							)}
						>
							{selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
						</span>
						<span className="flex min-w-0 flex-col gap-0.5">
							<span className="text-sm capitalize text-white">{role}</span>
							<span className="text-xs text-white/50">
								{allowed ? ROLE_BLURB[role] : "Above your own role."}
							</span>
						</span>
						<span className="ml-auto shrink-0 text-xs tabular-nums text-white/30">
							{resolveCapabilities(role).size}
						</span>
					</button>
				);
			})}
		</div>
	);
}

export function LocationField({
	value,
	onChange,
	locations,
}: {
	/** null means every location, including ones added later — not a snapshot of today's. */
	value: number[] | null;
	onChange: (ids: number[] | null) => void;
	locations: Location[];
}) {
	const all = value === null;

	return (
		<div className="rounded-xl border border-white/10">
			<div className="px-4 py-3">
				<ToggleRow
					label="All locations"
					description="Reaches every location in this franchise, including new ones."
					checked={all}
					onChange={(on) => onChange(on ? null : [])}
				/>
			</div>

			{all ? null : (
				<>
					<ul className="max-h-56 overflow-y-auto border-t border-white/10">
						{locations.map((location) => {
							const checked = value.includes(location.location_id);
							return (
								<li key={location.location_id}>
									<label className="flex cursor-pointer items-center gap-3 px-4 py-2 transition-colors hover:bg-white/5">
										<input
											type="checkbox"
											checked={checked}
											onChange={() =>
												onChange(
													checked
														? value.filter((id) => id !== location.location_id)
														: [...value, location.location_id],
												)
											}
											className="h-4 w-4 shrink-0 accent-white"
										/>
										<span className="truncate text-sm text-white/80">
											{getLocationDisplayName(location)}
										</span>
									</label>
								</li>
							);
						})}
					</ul>
					{value.length === 0 ? (
						<p className="border-t border-white/10 px-4 py-2 text-xs text-amber-300/80">
							Pick at least one location.
						</p>
					) : null}
				</>
			)}
		</div>
	);
}

export function OverridesField({
	role,
	value,
	onChange,
	canGrantCapability,
}: {
	role: FranchiseRole;
	value: CapabilityOverrides;
	onChange: (overrides: CapabilityOverrides) => void;
	/** Nobody hands out more than they hold, so what the caller lacks is not offered —
	 *  the same rule the route enforces on save. */
	canGrantCapability?: (capability: Capability) => boolean;
}) {
	const base = resolveCapabilities(role);
	const effective = resolveCapabilities(role, value);
	const changed = (value.grant?.length ?? 0) + (value.revoke?.length ?? 0);

	// A capability matching its role default is stored in neither list — an override that
	// says what the role already says would silently survive a later role change.
	const set = (capability: Capability, on: boolean) => {
		const grant = (value.grant ?? []).filter((c) => c !== capability);
		const revoke = (value.revoke ?? []).filter((c) => c !== capability);
		if (on !== base.has(capability)) (on ? grant : revoke).push(capability);
		onChange({
			...(grant.length > 0 && { grant }),
			...(revoke.length > 0 && { revoke }),
		});
	};

	const row = (capability: Capability) => {
		const on = effective.has(capability);
		const accent = on === base.has(capability) ? undefined : on ? "added" : "removed";
		const locked = !(canGrantCapability?.(capability) ?? true);

		return (
			<ToggleRow
				key={capability}
				label={label(capability)}
				checked={on}
				onChange={(next) => set(capability, next)}
				accent={accent}
				disabled={locked}
				description={
					locked ? (
						"You don't hold this yourself."
					) : accent ? (
						<button
							type="button"
							onClick={() => set(capability, base.has(capability))}
							className={twMerge(
								"underline decoration-dotted underline-offset-2 transition-colors",
								accent === "added"
									? "text-emerald-300/80 hover:text-emerald-200"
									: "text-amber-300/80 hover:text-amber-200",
							)}
						>
							{accent === "added" ? "Added for this user" : "Removed for this user"} —
							undo
						</button>
					) : (
						`${on ? "Included with" : "Not included with"} ${role}`
					)
				}
			/>
		);
	};

	return (
		<Section
			title="What they can do"
			description={`Start from the ${role} defaults, then change only what differs.`}
			aside={
				changed > 0 ? (
					<button
						type="button"
						onClick={() => onChange({})}
						className="transition-colors hover:text-white"
					>
						{changed} changed — reset all
					</button>
				) : (
					"Matching defaults"
				)
			}
		>
			<div className="flex flex-col gap-6 rounded-xl border border-white/10 px-4 py-4">
				<div className="flex flex-col gap-4">
					<h4 className="text-xs uppercase tracking-widest text-white/40">Pages</h4>
					{PAGE_CAPABILITIES.map(row)}
				</div>

				{Object.entries(ACTION_GROUPS).map(([area, capabilities]) => (
					<div key={area} className="flex flex-col gap-4 border-t border-white/5 pt-6">
						<h4 className="text-xs uppercase tracking-widest text-white/40">{area}</h4>
						{capabilities.map(row)}
					</div>
				))}
			</div>
		</Section>
	);
}
