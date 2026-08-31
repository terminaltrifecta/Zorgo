import React from "react"
import { twMerge } from "tailwind-merge"
import {
  Filter,
  NavArrowDown,
  NavArrowLeft,
  NavArrowRight,
  NavArrowUp,
  Plus,
  Search,
} from "iconoir-react"

type Mode = "compact" | "default" | "spacious"

// Two real densities. "spacious" survives as an alias so existing call sites keep
// working — px-6 py-4 pushed related cells far enough apart to read as separate rows.
const paddingByMode: Record<Mode, string> = {
  compact: "px-4 py-2",
  default: "px-4 py-3",
  spacious: "px-4 py-3",
}

/** Quiet bordered control: transparent until hovered. The table's default verb. */
export const CONTROL =
  "flex items-center gap-2 rounded-md border border-transparent px-2 py-1 text-sm text-white/60 outline-none transition-colors hover:border-white/10 hover:bg-white/5 hover:text-white disabled:opacity-50"

/** Standing select/chip — a control holding a value, so it keeps its border. */
export const CHIP =
  "rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/70 outline-none transition-colors hover:border-white/20 focus:border-white/30 disabled:opacity-50"

export function TableContainer({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={twMerge(
        "rounded-2xl border border-white/10 bg-lighterBg overflow-hidden",
        className,
      )}
    >
      {children}
    </div>
  )
}

export interface PrimaryAction {
  label: string
  icon?: React.ElementType
  onClick: () => void
}

interface TableToolbarProps {
  selectedCount: number
  onClear: () => void
  /** Bulk controls, rendered only while rows are selected. */
  actions?: React.ReactNode
  search?: {
    value: string
    onChange: (value: string) => void
    placeholder?: string
  }
  filterCount?: number
  onToggleFilters?: () => void
  primaryAction?: PrimaryAction
}

/**
 * One strip, two states, same place. Selecting a row turns the search bar into the
 * action bar and clearing turns it back — so the controls never move and nothing
 * floats over the page to reach them.
 */
export function TableToolbar({
  selectedCount,
  onClear,
  actions,
  search,
  filterCount = 0,
  onToggleFilters,
  primaryAction,
}: TableToolbarProps) {
  if (selectedCount > 0) {
    return (
      <div className="flex flex-wrap items-center gap-2 px-4 py-2">
        <span className="mr-auto text-sm text-white/60">
          {selectedCount} selected
        </span>
        {actions}
        <button onClick={onClear} className={CONTROL}>
          Clear
        </button>
      </div>
    )
  }

  const Icon = primaryAction?.icon ?? Plus

  return (
    <div className="flex items-center gap-2 px-4 py-2">
      {search && (
        <>
          <Search className="h-4 w-4 shrink-0 text-white/30" />
          <input
            type="search"
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            placeholder={search.placeholder ?? "Search"}
            className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/30"
          />
        </>
      )}
      {!search && <span className="flex-1" />}
      {onToggleFilters && (
        <button onClick={onToggleFilters} className={CONTROL}>
          <Filter className="h-4 w-4" />
          Filter{filterCount ? ` · ${filterCount}` : ""}
        </button>
      )}
      {primaryAction && (
        <button
          onClick={primaryAction.onClick}
          className="flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-sm font-semibold text-primaryBg transition-opacity hover:opacity-90"
        >
          <Icon className="h-4 w-4" strokeWidth={2.5} />
          {primaryAction.label}
        </button>
      )}
    </div>
  )
}

export interface FilterDef {
  id: string
  /** Prefixes every option so a chip reads "Role: owner" on its own. */
  label: string
  options: { value: string; label: string }[]
}

interface FilterChipsProps {
  filters: FilterDef[]
  values: Record<string, string>
  onChange: (id: string, value: string) => void
  onReset: () => void
}

export function FilterChips({
  filters,
  values,
  onChange,
  onReset,
}: FilterChipsProps) {
  const active = filters.filter((f) => values[f.id]).length

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-white/5 px-4 py-2">
      {filters.map((filter) => (
        <select
          key={filter.id}
          value={values[filter.id] ?? ""}
          onChange={(e) => onChange(filter.id, e.target.value)}
          className={CHIP}
        >
          <option value="">{filter.label}: any</option>
          {filter.options.map((option) => (
            <option key={option.value} value={option.value}>
              {filter.label}: {option.label}
            </option>
          ))}
        </select>
      ))}
      {active > 0 && (
        <button onClick={onReset} className={CONTROL}>
          Reset
        </button>
      )}
    </div>
  )
}

interface TableHeaderProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  mode?: Mode
  sorted?: "asc" | "desc" | false
  sortable?: boolean
  onClick?: React.MouseEventHandler<HTMLTableCellElement>
  children: React.ReactNode
}

export function TableHeader({
  mode = "default",
  sorted,
  sortable,
  onClick,
  children,
  className,
  ...props
}: TableHeaderProps) {
  return (
    <th
      className={twMerge(
        paddingByMode[mode],
        "group/th text-left text-xs font-medium uppercase tracking-widest text-white/40 select-none",
        onClick && "cursor-pointer transition-colors hover:text-white/70",
        className,
      )}
      onClick={onClick}
      {...props}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {sorted === "asc" && <NavArrowUp className="h-3 w-3 text-white/70" />}
        {sorted === "desc" && <NavArrowDown className="h-3 w-3 text-white/70" />}
        {/* Sortable but unsorted: the affordance appears under the cursor rather than
            sitting in every header competing with the label. */}
        {!sorted && sortable && (
          <NavArrowDown className="h-3 w-3 text-white/25 opacity-0 transition-opacity group-hover/th:opacity-100" />
        )}
      </span>
    </th>
  )
}

interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  clickable?: boolean
  selected?: boolean
  children: React.ReactNode
}

export function TableRow({
  clickable,
  selected,
  children,
  className,
  ...props
}: TableRowProps) {
  return (
    <tr
      className={twMerge(
        "group border-t border-white/5 transition-colors",
        selected ? "bg-white/10" : "hover:bg-white/5",
        clickable && "cursor-pointer",
        className,
      )}
      {...props}
    >
      {children}
    </tr>
  )
}

interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  mode?: Mode
  children?: React.ReactNode
}

export function TableCell({
  mode = "default",
  children,
  className,
  ...props
}: TableCellProps) {
  return (
    <td
      className={twMerge(paddingByMode[mode], "text-sm text-white/70 align-middle", className)}
      {...props}
    >
      {children}
    </td>
  )
}

interface TableFooterProps {
  showing: number
  total: number
  /** Singular noun; pluralised with a trailing "s". */
  noun?: string
  page?: number
  pageCount?: number
  onPrev?: () => void
  onNext?: () => void
}

export function TableFooter({
  showing,
  total,
  noun = "result",
  page,
  pageCount,
  onPrev,
  onNext,
}: TableFooterProps) {
  const paged = page != null && pageCount != null && pageCount > 1

  return (
    <div className="flex items-center gap-4 border-t border-white/10 px-4 py-3 text-xs text-white/40">
      <span>
        Showing {showing} of {total} {total === 1 ? noun : `${noun}s`}
      </span>
      {paged && (
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onPrev}
            disabled={page <= 1}
            aria-label="Previous page"
            className={twMerge(CONTROL, "px-1 py-1 disabled:opacity-25")}
          >
            <NavArrowLeft className="h-4 w-4" />
          </button>
          <span className="tabular-nums">
            Page {page} of {pageCount}
          </span>
          <button
            onClick={onNext}
            disabled={page >= pageCount}
            aria-label="Next page"
            className={twMerge(CONTROL, "px-1 py-1 disabled:opacity-25")}
          >
            <NavArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}

export function EmptyState({ children }: { children?: React.ReactNode }) {
  return (
    <div className="px-4 py-12 text-center text-sm text-white/40">
      {children ?? "No results"}
    </div>
  )
}

/**
 * @deprecated Floating bar, superseded by TableToolbar's selection state. Kept only for
 * apps/zorgo_dev_portal/app/portal/sales/page.tsx, which hand-rolls its own table and
 * imports this directly — see the TODO there. Delete with that migration.
 */
export function BulkBar({
  count,
  onClear,
  children,
}: {
  count: number
  onClear: () => void
  children: React.ReactNode
}) {
  return (
    <div
      className={twMerge(
        "fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl border border-white/10 bg-neutral-900 px-4 py-3 shadow-2xl transition-all duration-200",
        count > 0 ? "opacity-100 translate-y-0" : "opacity-0 pointer-events-none translate-y-2",
      )}
    >
      <span className="text-sm text-white/60 mr-2">{count} selected</span>
      {children}
      <button
        onClick={onClear}
        className="ml-2 text-white/40 hover:text-white transition-colors text-base leading-none"
        aria-label="Clear selection"
      >
        ✕
      </button>
    </div>
  )
}
