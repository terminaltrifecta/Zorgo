import type { ColumnDef } from "@tanstack/react-table"

export type { ColumnDef }

export type TableFilter<K extends string = string> = Partial<Record<K | "search", string | null>>

export type Action<T> = {
  key: string
  icon: React.ElementType
  label: string
  handler?: (rows: T[]) => void
  allowBulk?: boolean
  // When set, the bulk bar renders this instead of the default icon+label
  // button — for actions that need a control (e.g. a field-edit dropdown)
  // rather than firing immediately on click.
  render?: (rows: T[]) => React.ReactNode
}

export type ServerPagination = {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

export type TableProps<T> = {
  data: T[]
  columns: ColumnDef<T>[]
  mode: "compact" | "default" | "spacious"
  filter?: TableFilter
  searchPlaceholder?: string
  pagination?: ServerPagination
  onRowClick?: (row: T) => void
  actions?: Action<T>[]
  loading?: boolean
  emptyState?: React.ReactNode
}
