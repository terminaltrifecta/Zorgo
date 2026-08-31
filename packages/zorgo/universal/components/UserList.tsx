"use client";

import { useMemo } from "react";
import { MoreHoriz, Plus } from "iconoir-react";
import {
  FRANCHISE_ROLES,
  PORTAL_ROLES,
  inviteState,
  type UserGrant,
} from "../capabilities";
import useLocationStore from "../store/LocationStore";
import { getLocationDisplayName, type Location } from "../interfaces";
import {
  CHIP,
  Table,
  type Action,
  type ColumnDef,
  type FilterDef,
} from "./Table";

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

// The portal ladder outranks the franchise one: a portal grant is cross-franchise, so
// that is the role a row belongs to wherever both are present.
export const roleOf = (user: UserGrant) => user.portal_role ?? user.role ?? "no role";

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

  const columns = useMemo<ColumnDef<UserGrant>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        accessorFn: (user) =>
          [user.name, user.email, user.user_id].filter(Boolean).join(" "),
        cell: ({ row }) => {
          const user = row.original;
          return (
            <div className="flex min-w-0 items-center gap-3">
              <Avatar user={user} />
              <div className="flex min-w-0 flex-col">
                {user.name && (
                  <span className="truncate text-sm text-white">{user.name}</span>
                )}
                <span className="truncate text-xs text-white/50">
                  {user.email ?? user.user_id}
                </span>
              </div>
              <Status user={user} />
            </div>
          );
        },
      },
      // Filter-only: the group heading a row sits under already names its role, so a
      // role column would repeat it in every row. It exists so the filter has a column.
      {
        id: "role",
        header: "Role",
        accessorFn: roleOf,
        meta: { className: "hidden" },
      },
      {
        id: "location",
        header: "Location access",
        accessorFn: (user) => scopeLabel(user, locations),
        meta: { className: "hidden sm:table-cell" },
        filterFn: (row, _id, value) => matchesLocation(row.original, value),
        cell: ({ getValue }) => (
          <span className="truncate text-xs text-white/40">{getValue<string>()}</span>
        ),
      },
      {
        id: "overrides",
        header: "Overrides",
        enableSorting: false,
        meta: { className: "hidden sm:table-cell" },
        cell: ({ row }) => <OverrideCount user={row.original} />,
      },
    ],
    [locations],
  );

  const filters = useMemo<FilterDef[]>(() => {
    const defs: FilterDef[] = [
      {
        id: "role",
        label: "Role",
        options: roles.map((role) => ({ value: role, label: role })),
      },
    ];
    if (locationOptions)
      defs.push({
        id: "location",
        label: "Location",
        options: locationOptions.map((loc) => ({
          value: String(loc.location_id),
          label: getLocationDisplayName(loc),
        })),
      });
    return defs;
  }, [roles, locationOptions]);

  const actions = useMemo<Action<UserGrant>[]>(() => {
    const list: Action<UserGrant>[] = [];
    if (onChangeRole)
      list.push({
        key: "role",
        icon: Plus,
        label: "Change role",
        allowBulk: true,
        render: (selected, run) => (
          <select
            value=""
            onChange={(e) =>
              e.target.value && run(onChangeRole(selected, e.target.value))
            }
            className={`${CHIP} capitalize`}
          >
            <option value="">Change role…</option>
            {roles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        ),
      });
    if (onRevoke)
      list.push({
        key: "revoke",
        icon: MoreHoriz,
        label: "Revoke access",
        allowBulk: true,
        destructive: true,
        handler: onRevoke,
      });
    if (onManage)
      list.push({
        key: "manage",
        icon: MoreHoriz,
        label: "Manage user",
        handler: ([user]) => user && onManage(user),
      });
    return list;
  }, [onChangeRole, onRevoke, onManage, roles]);

  return (
    <Table
      data={users}
      columns={columns}
      loading={loading}
      noun="user"
      emptyState={empty}
      getRowId={(user) => user.user_id}
      enableRowSelection={canActOn}
      groupBy={roleOf}
      groupOrder={ROLE_ORDER}
      filters={filters}
      actions={actions}
      search={{ placeholder: "Search users" }}
      primaryAction={onInvite ? { label: "Invite", onClick: onInvite } : undefined}
      onRowClick={onManage}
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
        className="h-7 w-7 flex-shrink-0 rounded-full"
      />
    );

  const source = user.name ?? user.email ?? "";
  return (
    <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-xs uppercase text-white/60">
      {source.slice(0, 1)}
    </div>
  );
}

// The role heading already says what the role grants. This column exists only for the
// delta on top of it, so a row matching its role stays blank rather than saying "none".
function OverrideCount({ user }: { user: UserGrant }) {
  const granted = user.overrides?.grant ?? [];
  const revoked = user.overrides?.revoke ?? [];
  if (granted.length + revoked.length === 0) return null;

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
    <span title={detail} className="cursor-help text-xs tabular-nums text-white/50">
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

/**
 * A grant with no location_ids reaches every location, so it survives any location
 * filter rather than being narrowed out of one.
 */
export function matchesLocation(user: UserGrant, locationId: string): boolean {
  const ids = user.location_ids;
  return !ids?.length || ids.includes(Number(locationId));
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
