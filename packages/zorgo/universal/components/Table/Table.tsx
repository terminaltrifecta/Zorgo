import React, { Fragment, useMemo, useState } from "react"
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
  type ColumnFiltersState,
  type RowSelectionState,
} from "@tanstack/react-table"
import { twMerge } from "tailwind-merge"
import {
  TableContainer,
  TableHeader,
  TableRow,
  TableCell,
  Pagination,
  BulkBar,
  EmptyState,
} from "./primitives"
import { TableCompact } from "./TableCompact"
import type { TableProps, Action } from "./types"

// Stable reference: passing a fresh `[]` literal as controlled table state every render makes
// tanstack-table think columnFilters changed on every render, which retriggers its internal
// auto-reset effects and causes an infinite render loop.
const EMPTY_COLUMN_FILTERS: ColumnFiltersState = []

export function Table<T>({
  data,
  columns,
  mode,
  filter,
  searchPlaceholder,
  pagination,
  onRowClick,
  actions,
  loading,
  emptyState,
}: TableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [internalGlobalFilter, setInternalGlobalFilter] = useState("")

  const isControlled = filter !== undefined
  const isServerPagination = pagination !== undefined

  const derivedColumnFilters = useMemo<ColumnFiltersState>(
    () =>
      isControlled
        ? Object.entries(filter!)
            .filter(([k, v]) => k !== "search" && v != null)
            .map(([id, value]) => ({ id, value: value as string }))
        : EMPTY_COLUMN_FILTERS,
    [isControlled, filter],
  )

  const serverPaginationState = useMemo(
    () => (isServerPagination ? { pageIndex: pagination.page - 1, pageSize: pagination.pageSize } : undefined),
    [isServerPagination, pagination?.page, pagination?.pageSize],
  )

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      rowSelection,
      globalFilter: isControlled ? (filter?.search ?? "") : internalGlobalFilter,
      columnFilters: derivedColumnFilters,
      ...(serverPaginationState ? { pagination: serverPaginationState } : {}),
    },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(!isServerPagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    ...(isServerPagination
      ? {
          manualPagination: true,
          pageCount: Math.ceil(pagination.total / pagination.pageSize),
        }
      : {}),
  })

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original)
  const bulkActions = actions?.filter((a): a is Action<T> => !!a.allowBulk) ?? []
  const rowOnlyActions = actions?.filter((a) => !a.allowBulk) ?? []

  const rows = table.getRowModel().rows

  const clientPageCount = table.getPageCount()
  const showPagination =
    isServerPagination
      ? pagination.total > pagination.pageSize
      : clientPageCount > 1

  const currentPage = isServerPagination
    ? pagination.page
    : table.getState().pagination.pageIndex + 1
  const totalPages = isServerPagination
    ? Math.ceil(pagination.total / pagination.pageSize)
    : clientPageCount

  function handlePrev() {
    if (isServerPagination) {
      pagination.onPageChange(pagination.page - 1)
    } else {
      table.previousPage()
    }
  }

  function handleNext() {
    if (isServerPagination) {
      pagination.onPageChange(pagination.page + 1)
    } else {
      table.nextPage()
    }
  }

  return (
    <>
      <TableContainer>
        {!isControlled && searchPlaceholder && (
          <div className="px-4 py-3 border-b border-white/10">
            <input
              type="search"
              value={internalGlobalFilter}
              onChange={(e) => setInternalGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-white/20 transition-colors"
            />
          </div>
        )}

        {mode === "compact" ? (
          loading ? (
            <div className="px-6 py-8 text-sm text-white/40">Loading…</div>
          ) : rows.length === 0 ? (
            <EmptyState>{emptyState}</EmptyState>
          ) : (
            <TableCompact rows={rows} onRowClick={onRowClick} actions={actions} />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-white/10">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => (
                      <TableHeader
                        key={header.id}
                        mode={mode}
                        sorted={header.column.getIsSorted()}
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
                    {rowOnlyActions.length > 0 && (
                      <th className={twMerge("w-16", mode === "spacious" ? "px-6 py-4" : "px-4 py-3")} />
                    )}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td
                      colSpan={columns.length + (rowOnlyActions.length > 0 ? 1 : 0)}
                      className="px-6 py-8 text-sm text-white/40"
                    >
                      Loading…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + (rowOnlyActions.length > 0 ? 1 : 0)}>
                      <EmptyState>{emptyState}</EmptyState>
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <TableRow
                      key={row.id}
                      index={index}
                      clickable={!!onRowClick}
                      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} mode={mode}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                      {rowOnlyActions.length > 0 && (
                        <TableCell mode={mode} className="w-16">
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {rowOnlyActions.map((action) => {
                              const Icon = action.icon
                              return (
                                <button
                                  key={action.key}
                                  title={action.label}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    action.handler?.([row.original])
                                  }}
                                  className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                                >
                                  <Icon className="w-4 h-4" />
                                </button>
                              )
                            })}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {showPagination && (
          <Pagination
            page={currentPage}
            pageCount={totalPages}
            onPrev={handlePrev}
            onNext={handleNext}
          />
        )}
      </TableContainer>

      {bulkActions.length > 0 && (
        <BulkBar count={selectedRows.length} onClear={() => setRowSelection({})}>
          {bulkActions.map((action) => {
            if (action.render) return <Fragment key={action.key}>{action.render(selectedRows)}</Fragment>
            const Icon = action.icon
            return (
              <button
                key={action.key}
                onClick={() => action.handler?.(selectedRows)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 text-sm text-white/80 hover:text-white transition-colors"
              >
                <Icon className="w-4 h-4" />
                {action.label}
              </button>
            )
          })}
        </BulkBar>
      )}
    </>
  )
}
