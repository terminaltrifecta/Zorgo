"use client";

import type { ReactNode } from "react";
import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { NavArrowDown } from "iconoir-react";
import {
  FRANCHISE_ROLES,
  PORTAL_ROLES,
  inviteState,
  type UserGrant,
} from "../capabilities";
import useLocationStore from "../store/LocationStore";
import { getLocationDisplayName, type Location } from "../interfaces";

export interface UserListSelection {
  selected: string[];
  onChange: (userIds: string[]) => void;
  /** Rows the caller may act on. Anyone else gets no checkbox rather than a
   *  checkbox whose action would be refused. */
  selectable?: (user: UserGrant) => boolean;
}

interface UserListProps {
  users: UserGrant[];
  loading?: boolean;
  empty?: string;
  /** Filter controls, rendered as the card's toolbar. Replaced by the bulk action
   *  bar while a selection is live. */
  filters?: ReactNode;
  /** Shown in place of `filters` when something is selected. */
  bulkActions?: ReactNode;
  selection?: UserListSelection;
  /** Rendered at the end of each row — row-level controls the caller owns. */
  actions?: (user: UserGrant) => ReactNode;
}

// Most- to least-privileged, so the roster reads top-down as "who can do the most".
// Same order the invite endpoint ranks against, not a display preference.
const ROLE_ORDER: string[] = [...FRANCHISE_ROLES, ...PORTAL_ROLES];

export function UserList({
  users,
  loading,
  empty = "No users yet.",
  filters,
  bulkActions,
  selection,
  actions,
}: UserListProps) {
  const locations = useLocationStore((state) => state.locations);

  const groups = ROLE_ORDER.map((role) => ({
    role,
    members: users.filter((user) => (user.portal_role ?? user.role) === role),
  })).filter((group) => group.members.length > 0);

  const ungrouped = users.filter(
    (user) => !ROLE_ORDER.includes(user.portal_role ?? user.role ?? ""),
  );
  if (ungrouped.length > 0) groups.push({ role: "no role", members: ungrouped });

  const selectable = users.filter((user) => selection?.selectable?.(user) ?? true);
  const selectedCount = selection?.selected.length ?? 0;
  const allSelected = selectable.length > 0 && selectedCount === selectable.length;

  const grid = selection
    ? "grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[auto_minmax(0,1fr)_10rem_4rem_5rem]"
    : "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_10rem_4rem_5rem]";

  return (
    <div className="rounded-2xl border border-white/10 bg-lighterBg overflow-hidden">
      {(filters || bulkActions) && (
        <div className="border-b border-white/10 px-5 py-4">
          {selectedCount > 0 && bulkActions ? bulkActions : filters}
        </div>
      )}

      {loading ? (
        <p className="p-6 text-sm text-white/40">Loading…</p>
      ) : users.length === 0 ? (
        <p className="p-6 text-sm text-white/40">{empty}</p>
      ) : (
        <>
          <div
            className={`grid ${grid} items-center gap-4 border-b border-white/10 px-5 py-2 text-xs uppercase tracking-widest text-white/40`}
          >
            {selection && (
              <Checkbox
                checked={allSelected}
                indeterminate={selectedCount > 0 && !allSelected}
                onChange={() =>
                  selection.onChange(
                    allSelected ? [] : selectable.map((user) => user.user_id),
                  )
                }
                label="Select all users"
              />
            )}
            <span>Name</span>
            <span className="hidden sm:block">Access</span>
            <span className="hidden sm:block">Overrides</span>
            <span className="text-right sm:text-left">Status</span>
          </div>

          {groups.map(({ role, members }) => (
            <Disclosure key={role} defaultOpen>
              {({ open }) => (
                <section>
                  <DisclosureButton className="group flex w-full items-center gap-3 px-5 pt-4 pb-2 text-left">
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
                      {members.map((user) => (
                        <li
                          key={user.user_id}
                          className={`grid ${grid} items-center gap-4 border-t border-white/5 px-5 py-3`}
                        >
                          {selection && (
                            <Checkbox
                              checked={selection.selected.includes(user.user_id)}
                              disabled={!(selection.selectable?.(user) ?? true)}
                              onChange={() =>
                                selection.onChange(
                                  toggle(selection.selected, user.user_id),
                                )
                              }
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
                          </div>
                          <span className="hidden sm:block text-xs text-white/40 truncate">
                            {scopeLabel(user, locations)}
                          </span>
                          <OverrideCount user={user} />
                          <Status user={user} />
                          {actions?.(user)}
                        </li>
                      ))}
                    </ul>
                  </DisclosurePanel>
                </section>
              )}
            </Disclosure>
          ))}

          <p className="border-t border-white/10 px-5 py-3 text-xs text-white/40">
            Showing {users.length} {users.length === 1 ? "user" : "users"}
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
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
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

  return (
    <span
      title={detail}
      className="hidden sm:block text-xs tabular-nums text-white/50 cursor-help"
    >
      {granted.length ? `+${granted.length}` : ""}
      {granted.length && revoked.length ? " " : ""}
      {revoked.length ? `−${revoked.length}` : ""}
    </span>
  );
}

function Status({ user }: { user: UserGrant }) {
  const state = inviteState(user);
  if (state === "active")
    return <span className="text-xs text-white/30 text-right sm:text-left">Active</span>;

  return (
    <span
      className={`justify-self-end sm:justify-self-start shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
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
