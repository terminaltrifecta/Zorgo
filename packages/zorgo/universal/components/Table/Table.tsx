"use client"

import React, { Fragment, useMemo, useState } from "react"
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type ColumnFiltersState,
  type Row,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import { NavArrowDown } from "iconoir-react"
import { twMerge } from "tailwind-merge"
import {
  CONTROL,
  EmptyState,
  FilterChips,
  TableCell,
  TableContainer,
  TableFooter,
  TableHeader,
  TableRow,
  TableToolbar,
} from "./primitives"
import { TableCompact } from "./TableCompact"
import { Checkbox } from "./Checkbox"
import type { Action, TableProps } from "./types"

/**
 * Partitions rows into ordered sections. Keys named in `order` lead, in that order;
 * anything else trails in first-seen order rather than being dropped — a row whose
 * group nobody anticipated still has to appear somewhere.
 */
export function groupRows<R>(
  rows: R[],
  key: (row: R) => string,
  order?: readonly string[],
): { key: string; rows: R[] }[] {
  const buckets = new Map<string, R[]>()
  for (const row of rows) {
    const name = key(row)
    const bucket = buckets.get(name)
    if (bucket) bucket.push(row)
    else buckets.set(name, [row])
  }
  const led = (order ?? []).filter((name) => buckets.has(name))
  const rest = [...buckets.keys()].filter((name) => !led.includes(name))
  return [...led, ...rest].map((name) => ({ key: name, rows: buckets.get(name)! }))
}

/** Per-column Tailwind, for things the column itself owns — responsive hiding, width. */
const columnClass = (def: ColumnDef<any>) =>
  (def.meta as { className?: string } | undefined)?.className

const SELECT_COLUMN: ColumnDef<any> = {
  id: "__select",
  enableSorting: false,
  header: ({ table }) => (
    <Checkbox
      label="Select all"
      checked={table.getIsAllPageRowsSelected()}
      indeterminate={table.getIsSomePageRowsSelected()}
      onToggle={() => table.toggleAllPageRowsSelected()}
    />
  ),
  cell: ({ row }) => (
    <Checkbox
      label="Select row"
      checked={row.getIsSelected()}
      disabled={!row.getCanSelect()}
      onToggle={() => row.toggleSelected()}
    />
  ),
}

export function Table<T>({
  data,
  columns,
  mode = "default",
  pagination,
  onRowClick,
  actions,
  loading,
  emptyState,
  getRowId,
  enableRowSelection,
  search,
  filters,
  filterValues,
  onFilterChange,
  sort,
  onSortChange,
  primaryAction,
  groupBy,
  groupOrder,
  noun = "result",
}: TableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [internalSearch, setInternalSearch] = useState("")
  const [internalFilters, setInternalFilters] = useState<Record<string, string>>({})
  const [showFilters, setShowFilters] = useState(false)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const serverPaginated = pagination !== undefined
  // Sorting or filtering a server-paginated table would only reorder the page already
  // in hand while presenting as a sort of the whole set. No affordance beats a lying
  // one — a server-paginated caller sorts and filters at the endpoint or not at all.
  const clientDerived = !serverPaginated
  // A caller that owns the value is filtering the data itself, so the table must not
  // filter a second time on top of an already-narrowed set.
  const searchControlled = search?.onChange != null
  const searchValue = searchControlled ? (search?.value ?? "") : internalSearch
  const filtersControlled = onFilterChange != null
  const activeFilterValues = filtersControlled ? (filterValues ?? {}) : internalFilters
  // A server-paginated table can only sort honestly if the server does the sorting.
  const sortControlled = onSortChange != null

  const bulkActions = useMemo(
    () => actions?.filter((action): action is Action<T> => !!action.allowBulk) ?? [],
    [actions],
  )
  const rowActions = useMemo(
    () => actions?.filter((action) => !action.allowBulk) ?? [],
    [actions],
  )
  const selectable = bulkActions.length > 0

  const activeFilters = useMemo(
    () => Object.values(activeFilterValues).filter(Boolean).length,
    [activeFilterValues],
  )

  // Only the client-side path feeds tanstack; a controlled caller has already narrowed
  // the rows it handed over.
  const columnFilters = useMemo<ColumnFiltersState>(
    () =>
      filtersControlled || !clientDerived
        ? []
        : Object.entries(internalFilters)
            .filter(([, value]) => value)
            .map(([id, value]) => ({ id, value })),
    [filtersControlled, clientDerived, internalFilters],
  )

  const allColumns = useMemo(
    () => (selectable ? [SELECT_COLUMN as ColumnDef<T>, ...columns] : columns),
    [selectable, columns],
  )

  const table = useReactTable({
    data,
    columns: allColumns,
    state: {
      sorting: sortControlled ? (sort ? [sort] : []) : sorting,
      rowSelection,
      columnFilters,
      globalFilter: searchControlled ? "" : internalSearch,
      ...(serverPaginated
        ? { pagination: { pageIndex: pagination.page - 1, pageSize: pagination.pageSize } }
        : {}),
    },
    ...(getRowId ? { getRowId: (row: T) => getRowId(row) } : {}),
    ...(enableRowSelection ? { enableRowSelection: (row) => enableRowSelection(row.original) } : {}),
    enableSorting: clientDerived || sortControlled,
    ...(sortControlled ? { manualSorting: true } : {}),
    onSortingChange: (updater) => {
      if (!sortControlled) return setSorting(updater)
      const current = sort ? [sort] : []
      const next = typeof updater === "function" ? updater(current) : updater
      onSortChange(next[0] ?? null)
    },
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(serverPaginated
      ? { manualPagination: true, pageCount: Math.ceil(pagination.total / pagination.pageSize) }
      : { getPaginationRowModel: getPaginationRowModel() }),
  })

  const rows = table.getRowModel().rows
  const filteredCount = table.getFilteredRowModel().rows.length

  // Filtered, not core: narrowing the search or a filter drops the rows it hides out of
  // the selection, so a bulk action can never reach a row the operator can no longer see.
  const selectedRows = table.getFilteredSelectedRowModel().rows.map((row) => row.original)

  const columnCount = allColumns.length + (rowActions.length > 0 ? 1 : 0)
  const showToolbar = !!(search || filters?.length || primaryAction || selectable)

  const groups = useMemo(
    () => (groupBy ? groupRows(rows, (row) => groupBy(row.original), groupOrder) : null),
    [rows, groupBy, groupOrder],
  )

  async function run(work: void | Promise<unknown>) {
    setBusy(true)
    try {
      await work
      setRowSelection({})
    } finally {
      setBusy(false)
    }
  }

  const renderRow = (row: Row<T>) => (
    <TableRow
      key={row.id}
      selected={row.getIsSelected()}
      clickable={!!onRowClick}
      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
    >
      {row.getVisibleCells().map((cell) => (
        <TableCell
          key={cell.id}
          mode={mode}
          className={cell.column.id === "__select" ? "w-8" : columnClass(cell.column.columnDef)}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
      {rowActions.length > 0 && (
        <TableCell mode={mode} className="w-16">
          <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {rowActions.map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.key}
                  title={action.label}
                  aria-label={action.label}
                  onClick={(e) => {
                    e.stopPropagation()
                    action.handler?.([row.original])
                  }}
                  className="rounded-md p-1 text-white/30 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Icon className="h-4 w-4" />
                </button>
              )
            })}
          </div>
        </TableCell>
      )}
    </TableRow>
  )

  const body = loading ? (
    <div className="px-4 py-12 text-sm text-white/40">Loading…</div>
  ) : data.length === 0 ? (
    <EmptyState>{emptyState}</EmptyState>
  ) : rows.length === 0 ? (
    <EmptyState>No {noun}s match these filters.</EmptyState>
  ) : null

  return (
    <TableContainer>
      {showToolbar && (
        <div className="border-b border-white/10">
          <TableToolbar
            selectedCount={selectedRows.length}
            onClear={() => setRowSelection({})}
            search={
              search && {
                value: searchValue,
                placeholder: search.placeholder,
                onChange: searchControlled ? search.onChange! : setInternalSearch,
              }
            }
            filterCount={activeFilters}
            onToggleFilters={
              (clientDerived || filtersControlled) && filters?.length
                ? () => setShowFilters((open) => !open)
                : undefined
            }
            primaryAction={primaryAction}
            actions={bulkActions.map((action) => {
              if (action.render)
                return (
                  <Fragment key={action.key}>{action.render(selectedRows, run)}</Fragment>
                )
              const Icon = action.icon
              return (
                <button
                  key={action.key}
                  disabled={busy}
                  onClick={() => run(action.handler?.(selectedRows))}
                  className={twMerge(
                    CONTROL,
                    action.destructive &&
                      "text-red-300 hover:bg-red-500/10 hover:text-red-200",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {action.label}
                </button>
              )
            })}
          />
          {(clientDerived || filtersControlled) &&
          filters?.length &&
          (showFilters || activeFilters > 0) ? (
            <FilterChips
              filters={filters}
              values={activeFilterValues}
              onChange={(id, value) =>
                filtersControlled
                  ? onFilterChange(id, value)
                  : setInternalFilters((v) => ({ ...v, [id]: value }))
              }
              onReset={() =>
                filtersControlled
                  ? filters.forEach((f) => onFilterChange(f.id, ""))
                  : setInternalFilters({})
              }
            />
          ) : null}
        </div>
      )}

      {body ??
        (mode === "compact" && !groups ? (
          <TableCompact rows={rows} onRowClick={onRowClick} actions={actions} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="border-b border-white/10">
                    {headerGroup.headers.map((header) => (
                      <TableHeader
                        key={header.id}
                        mode={mode}
                        sortable={header.column.getCanSort()}
                        sorted={header.column.getIsSorted()}
                        className={
                          header.column.id === "__select"
                            ? "w-8"
                            : columnClass(header.column.columnDef)
                        }
                        onClick={
                          header.column.getCanSort()
                            ? header.column.getToggleSortingHandler()
                            : undefined
                        }
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHeader>
                    ))}
                    {rowActions.length > 0 && <th className="w-16" />}
                  </tr>
                ))}
              </thead>

              {groups ? (
                groups.map(({ key, rows: groupRows }) => {
                  const open = !collapsed.includes(key)
                  return (
                    <tbody key={key}>
                      <tr>
                        <td colSpan={columnCount} className="px-4 pt-4 pb-2">
                          <button
                            onClick={() =>
                              setCollapsed((keys) =>
                                open ? [...keys, key] : keys.filter((k) => k !== key),
                              )
                            }
                            aria-expanded={open}
                            className="group/section flex w-full items-center gap-3 text-left"
                          >
                            <NavArrowDown
                              className={`h-4 w-4 text-white/40 transition-transform ${open ? "" : "-rotate-90"}`}
                            />
                            <span className="text-xs uppercase tracking-widest text-white/40">
                              {key}
                            </span>
                            <span className="text-xs tabular-nums text-white/30">
                              {groupRows.length}
                            </span>
                            <span className="h-px flex-1 bg-white/10 transition-colors group-hover/section:bg-white/20" />
                          </button>
                        </td>
                      </tr>
                      {open && groupRows.map(renderRow)}
                    </tbody>
                  )
                })
              ) : (
                <tbody>{rows.map(renderRow)}</tbody>
              )}
            </table>
          </div>
        ))}

      {!loading && data.length > 0 && (
        <TableFooter
          noun={noun}
          showing={serverPaginated ? rows.length : filteredCount}
          total={serverPaginated ? pagination.total : data.length}
          page={serverPaginated ? pagination.page : table.getState().pagination.pageIndex + 1}
          pageCount={table.getPageCount()}
          onPrev={() =>
            serverPaginated ? pagination.onPageChange(pagination.page - 1) : table.previousPage()
          }
          onNext={() =>
            serverPaginated ? pagination.onPageChange(pagination.page + 1) : table.nextPage()
          }
        />
      )}
    </TableContainer>
  )
}
