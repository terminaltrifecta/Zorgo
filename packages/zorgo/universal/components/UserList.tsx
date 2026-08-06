"use client";

import { useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { Filter, MoreHoriz, NavArrowDown, Plus, Search } from "iconoir-react";
import {
  FRANCHISE_ROLES,
  PORTAL_ROLES,
  inviteState,
  type UserGrant,
} from "../capabilities";
import useLocationStore from "../store/LocationStore";
import { getLocationDisplayName, type Location } from "../interfaces";

interface UserListProps {
  users: UserGrant[];
  loading?: boolean;
  empty?: string;
  /** Roles offered by the role filter and the bulk role menu — the franchise ladder
   *  here, PORTAL_ROLES in the dev portal. */
  roles?: readonly string[];
  /** Locations the location filter offers. Omitted hides that filter, which is what
   *  the portal wants: a cross-franchise grant has no location to narrow to. */
  locations?: Location[];
  /** Rows this caller may act on. Everyone else gets a disabled checkbox rather than
   *  one whose action the server would refuse. */
  canActOn?: (user: UserGrant) => boolean;
  onInvite?: () => void;
  /** Bulk handlers. Passing neither hides selection entirely — checkboxes with
   *  nothing to apply are just decoration. Resolve when the work is done; the list
   *  clears its selection then. Confirmation belongs to the caller, which owns the
   *  app's modal. */
  onChangeRole?: (users: UserGrant[], role: string) => Promise<unknown>;
  onRevoke?: (users: UserGrant[]) => Promise<unknown>;
  /** Wires the per-row overflow button. Where a manage-user modal hangs. */
  onManage?: (user: UserGrant) => void;
}

// Most- to least-privileged, so the roster reads top-down as "who can do the most".
// Same order the invite endpoint ranks against, not a display preference.
const ROLE_ORDER: string[] = [...FRANCHISE_ROLES, ...PORTAL_ROLES];

// Table-level controls sit under the rows, not over them: quiet until hovered. The one
// filled control is whatever creates a new row.
const CONTROL =
  "flex items-center gap-2 rounded-md border border-transparent px-2 py-1 text-sm text-white/60 outline-none transition-colors hover:border-white/10 hover:bg-white/5 hover:text-white disabled:opacity-50";
const CHIP =
  "rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/70 outline-none transition-colors hover:border-white/20 focus:border-white/30 disabled:opacity-50";

export function UserList({
  users,
  loading,
  empty = "No users yet.",
  roles = FRANCHISE_ROLES,
  locations: locationOptions,
  canActOn,
  onInvite,
  onChangeRole,
  onRevoke,
  onManage,
}: UserListProps) {
  const locations = useLocationStore((state) => state.locations);

  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [locationId, setLocationId] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const activeFilters = [role, locationId].filter(Boolean).length;

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return users.filter((user) => {
      if (role && (user.portal_role ?? user.role) !== role) return false;
      // A grant with no location_ids reaches every location, so it survives any
      // location filter rather than being narrowed out.
      if (locationId) {
        const ids = user.location_ids;
        if (ids?.length && !ids.includes(Number(locationId))) return false;
      }
      if (!search) return true;
      return [user.name, user.email, user.portal_role ?? user.role].some((field) =>
        field?.toLowerCase().includes(search),
      );
    });
  }, [users, query, role, locationId]);

  const selectable = !!(onChangeRole || onRevoke);
  const canPick = (user: UserGrant) => selectable && (canActOn?.(user) ?? true);

  // Derived, not stored: narrowing the filters drops the rows it hides, so a bulk action
  // never reaches someone the operator can no longer see.
  const selectedUsers = visible.filter(
    (user) => selected.includes(user.user_id) && canPick(user),
  );
  const pickable = visible.filter(canPick);
  const allSelected =
    pickable.length > 0 && selectedUsers.length === pickable.length;

  async function run(action: Promise<unknown>) {
    setBusy(true);
    try {
      await action;
      setSelected([]);
    } finally {
      setBusy(false);
    }
  }

  const groups = ROLE_ORDER.map((role) => ({
    role,
    members: visible.filter((user) => (user.portal_role ?? user.role) === role),
  })).filter((group) => group.members.length > 0);

  const ungrouped = visible.filter(
    (user) => !ROLE_ORDER.includes(user.portal_role ?? user.role ?? ""),
  );
  if (ungrouped.length > 0) groups.push({ role: "no role", members: ungrouped });

  // Column count varies with what the caller wired in, and Tailwind cannot generate a
  // class name built at runtime — so the template rides a CSS var the static class reads.
  const cols = `${selectable ? "auto " : ""}minmax(0,1fr)${onManage ? " auto" : ""}`;
  const colsSm = `${selectable ? "auto " : ""}minmax(0,1fr) 12rem 7rem${onManage ? " auto" : ""}`;
  const grid =
    "grid grid-cols-[var(--cols)] sm:grid-cols-[var(--cols-sm)] items-center gap-6 px-4";

  return (
    <div
      style={{ "--cols": cols, "--cols-sm": colsSm } as CSSProperties}
      className="rounded-2xl border border-white/10 bg-lighterBg overflow-hidden"
    >
      {users.length > 0 && (
        <div className="border-b border-white/10">
          {selectedUsers.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 px-4 py-2">
              <span className="mr-auto text-sm text-white/60">
                {selectedUsers.length} selected
              </span>
              {onChangeRole && (
                <select
                  value=""
                  disabled={busy}
                  onChange={(e) =>
                    e.target.value && run(onChangeRole(selectedUsers, e.target.value))
                  }
                  className={`${CHIP} capitalize`}
                >
                  <option value="">Change role…</option>
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
              {onRevoke && (
                <button
                  onClick={() => run(onRevoke(selectedUsers))}
                  disabled={busy}
                  className={`${CONTROL} text-red-300 hover:bg-red-500/10 hover:text-red-200`}
                >
                  Revoke access
                </button>
              )}
              <button onClick={() => setSelected([])} className={CONTROL}>
                Clear
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 px-4 py-2">
                <Search className="h-4 w-4 shrink-0 text-white/30" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search users"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/30"
                />
                <button
                  onClick={() => setShowFilters((open) => !open)}
                  className={CONTROL}
                >
                  <Filter className="h-4 w-4" />
                  Filter{activeFilters ? ` · ${activeFilters}` : ""}
                </button>
                {onInvite && (
                  <button
                    onClick={onInvite}
                    className="flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-sm font-semibold text-primaryBg transition-opacity hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    Invite
                  </button>
                )}
              </div>

              {(showFilters || activeFilters > 0) && (
                <div className="flex flex-wrap items-center gap-2 border-t border-white/5 px-4 py-2">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className={`${CHIP} capitalize`}
                  >
                    <option value="">Role: any</option>
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        Role: {r}
                      </option>
                    ))}
                  </select>
                  {locationOptions && (
                    <select
                      value={locationId}
                      onChange={(e) => setLocationId(e.target.value)}
                      className={CHIP}
                    >
                      <option value="">Location: any</option>
                      {locationOptions.map((loc) => (
                        <option key={loc.location_id} value={loc.location_id}>
                          Location: {getLocationDisplayName(loc)}
                        </option>
                      ))}
                    </select>
                  )}
                  {activeFilters > 0 && (
                    <button
                      onClick={() => {
                        setRole("");
                        setLocationId("");
                      }}
                      className={CONTROL}
                    >
                      Reset
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {loading ? (
        <p className="p-6 text-sm text-white/40">Loading…</p>
      ) : users.length === 0 ? (
        <p className="p-6 text-sm text-white/40">{empty}</p>
      ) : visible.length === 0 ? (
        <p className="p-6 text-sm text-white/40">No users match these filters.</p>
      ) : (
        <>
          <div
            className={`${grid} border-b border-white/10 py-2 text-xs uppercase tracking-widest text-white/40`}
          >
            {selectable && (
              <Checkbox
                checked={allSelected}
                indeterminate={selectedUsers.length > 0 && !allSelected}
                onChange={() =>
                  setSelected(allSelected ? [] : pickable.map((user) => user.user_id))
                }
                label="Select all users"
              />
            )}
            <span>Name</span>
            <span className="hidden sm:block">Location access</span>
            <span className="hidden sm:block">Overrides</span>
          </div>

          {groups.map(({ role, members }) => (
            <Disclosure key={role} defaultOpen>
              {({ open }) => (
                <section>
                  <DisclosureButton className="group flex w-full items-center gap-3 px-4 pt-4 pb-2 text-left">
                    <NavArrowDown
                      className={`h-4 w-4 text-white/40 transition-transform ${open ? "" : "-rotate-90"}`}
                    />
                    <span className="text-xs uppercase tracking-widest text-white/40">
                      {role}
                    </span>
                    <span className="text-xs text-white/30">{members.length}</span>
                    <span className="h-px flex-1 bg-white/10 transition-colors group-hover:bg-white/20" />
                  </DisclosureButton>
                  <DisclosurePanel>
                    <ul>
                      {members.map((user) => {
                        const pick = () =>
                          setSelected(toggle(selected, user.user_id));
                        const checked = selectedUsers.includes(user);
                        // The checkbox is what selects, so the row itself is free to be
                        // the way in to one user. Falls back to selecting when there is
                        // nowhere to go.
                        const open = onManage ? () => onManage(user) : pick;

                        return (
                          <li
                            key={user.user_id}
                            onClick={canPick(user) ? open : undefined}
                            className={`${grid} border-t border-white/5 py-3 transition-colors ${
                              checked
                                ? "bg-white/10"
                                : canPick(user)
                                  ? "cursor-pointer hover:bg-white/5"
                                  : ""
                            }`}
                          >
                            {selectable && (
                              <Checkbox
                                checked={checked}
                                disabled={!canPick(user)}
                                // The row is the click target; without this the checkbox
                                // would toggle a second time and cancel itself out.
                                onClick={(e) => e.stopPropagation()}
                                onChange={pick}
                                label={`Select ${user.email ?? user.name ?? "user"}`}
                              />
                            )}
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar user={user} />
                              <div className="flex flex-col min-w-0">
                                {user.name && (
                                  <span className="text-sm text-white truncate">
                                    {user.name}
                                  </span>
                                )}
                                <span className="text-xs text-white/50 truncate">
                                  {user.email ?? user.user_id}
                                </span>
                              </div>
                              <Status user={user} />
                            </div>
                            <span className="hidden sm:block text-xs text-white/40 truncate">
                              {scopeLabel(user, locations)}
                            </span>
                            <OverrideCount user={user} />
                            {onManage && (
                              <button
                                aria-label={`Manage ${user.email ?? user.name ?? "user"}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onManage(user);
                                }}
                                className="rounded-md p-1 text-white/30 transition-colors hover:bg-white/10 hover:text-white"
                              >
                                <MoreHoriz className="h-4 w-4" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </DisclosurePanel>
                </section>
              )}
            </Disclosure>
          ))}

          <p className="border-t border-white/10 px-4 py-3 text-xs text-white/40">
            Showing {visible.length} of {users.length}{" "}
            {users.length === 1 ? "user" : "users"}
          </p>
        </>
      )}
    </div>
  );
}

const toggle = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((existing) => existing !== id) : [...ids, id];

function Checkbox({
  checked,
  indeterminate,
  disabled,
  onChange,
  onClick,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: () => void;
  onClick?: (e: MouseEvent) => void;
  label: string;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      onClick={onClick}
      ref={(el) => {
        if (el) el.indeterminate = indeterminate ?? false;
      }}
      className="h-4 w-4 shrink-0 accent-white disabled:opacity-25"
    />
  );
}

function Avatar({ user }: { user: UserGrant }) {
  if (user.avatar_url)
    return (
      <img
        src={user.avatar_url}
        alt=""
        referrerPolicy="no-referrer"
        className="h-7 w-7 rounded-full flex-shrink-0"
      />
    );

  const source = user.name ?? user.email ?? "";
  return (
    <div className="h-7 w-7 rounded-full bg-white/10 flex-shrink-0 flex items-center justify-center text-xs text-white/60 uppercase">
      {source.slice(0, 1)}
    </div>
  );
}

// The role heading already says what the role grants. This column exists only for the
// delta on top of it, so a row matching its role stays blank rather than saying "none".
function OverrideCount({ user }: { user: UserGrant }) {
  const granted = user.overrides?.grant ?? [];
  const revoked = user.overrides?.revoke ?? [];
  if (granted.length + revoked.length === 0)
    return <span className="hidden sm:block" />;

  const detail = [
    granted.length ? `Can also: ${granted.join(", ")}` : "",
    revoked.length ? `Cannot: ${revoked.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const label =
    granted.length && revoked.length
      ? `+${granted.length} −${revoked.length}`
      : granted.length
        ? `+${granted.length} added`
        : `−${revoked.length} removed`;

  return (
    <span
      title={detail}
      className="hidden sm:block text-xs tabular-nums text-white/50 cursor-help"
    >
      {label}
    </span>
  );
}

// Active is the assumption, so it says nothing. The chip only appears for the two states
// that mean "this row can't do anything yet" — an invite nobody accepted.
function Status({ user }: { user: UserGrant }) {
  const state = inviteState(user);
  if (state === "active") return null;

  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
        state === "expired"
          ? "bg-amber-500/15 text-amber-300"
          : "bg-blue-500/15 text-blue-300"
      }`}
    >
      {state === "expired" ? "Expired" : "Invited"}
    </span>
  );
}

// Reach only means something on the franchise axis — a portal role is cross-franchise
// and holds no location_ids to narrow.
function scopeLabel(user: UserGrant, locations: Location[]): string {
  if (user.portal_role || !user.role) return "";
  const ids = user.location_ids;
  if (!ids || ids.length === 0) return "All locations";

  const names = ids
    .map((id) => locations.find((l) => l.location_id === id))
    .filter((l): l is Location => l != null)
    .map(getLocationDisplayName);

  return names.length === ids.length ? names.join(", ") : `${ids.length} locations`;
}
