import type { ColumnDef } from "@tanstack/react-table"
import type { FilterDef, PrimaryAction } from "./primitives"

export type { ColumnDef }

export type Action<T> = {
  key: string
  icon: React.ElementType
  label: string
  /** Awaited; the selection clears once it resolves. */
  handler?: (rows: T[]) => void | Promise<unknown>
  allowBulk?: boolean
  /** Renders a control in the selection bar instead of a click-to-fire button — for
   *  actions that need a value (a role dropdown) rather than a verb. `run` hands the
   *  work back to the table so the selection clears on the same terms as a button. */
  render?: (rows: T[], run: (work: Promise<unknown>) => void) => React.ReactNode
  destructive?: boolean
}

export type ServerPagination = {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

export type TableSearch = {
  placeholder?: string
  /** Controlled — the caller owns the value and does the filtering itself, which is
   *  what a server-side search needs. Omit both to let the table filter its own rows. */
  value?: string
  onChange?: (value: string) => void
}

export type TableSort = { id: string; desc: boolean }

export type TableProps<T> = {
  data: T[]
  columns: ColumnDef<T>[]
  mode?: "compact" | "default" | "spacious"
  pagination?: ServerPagination
  onRowClick?: (row: T) => void
  actions?: Action<T>[]
  loading?: boolean
  emptyState?: React.ReactNode
  /** Stable identity so a selection survives paging and refetching. */
  getRowId?: (row: T) => string
  /** Rows this caller may act on. Everyone else gets a disabled checkbox rather than
   *  a missing one — the column stays aligned and the row stays visibly out of reach. */
  enableRowSelection?: (row: T) => boolean
  search?: TableSearch
  /** Each id names a column; that column's own filterFn decides what matching means. */
  filters?: FilterDef[]
  /** Controlled filters — pass both to own the values and filter the data yourself,
   *  which is what a server-paginated table needs. Omit to filter client-side. */
  filterValues?: Record<string, string>
  onFilterChange?: (id: string, value: string) => void
  /** Controlled sort. Supplying onSortChange is also what re-enables the sort
   *  affordance on a server-paginated table, since the server can then honour it. */
  sort?: TableSort | null
  onSortChange?: (sort: TableSort | null) => void
  primaryAction?: PrimaryAction
  /** Partitions rows into collapsible sections. */
  groupBy?: (row: T) => string
  /** Section order. Anything outside it collects in a trailing bucket. */
  groupOrder?: readonly string[]
  /** Singular noun for the footer count. */
  noun?: string
}
