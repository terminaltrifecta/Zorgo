import React from "react"
import { flexRender, Row } from "@tanstack/react-table"
import { twMerge } from "tailwind-merge"
import type { Action } from "./types"

interface TableCompactProps<T> {
  rows: Row<T>[]
  onRowClick?: (row: T) => void
  actions?: Action<T>[]
}

export function TableCompact<T>({ rows, onRowClick, actions }: TableCompactProps<T>) {
  const rowActions = actions?.filter((a) => !a.allowBulk) ?? []

  return (
    <ul className="divide-y divide-white/5">
      {rows.map((row) => (
        <li
          key={row.id}
          className={twMerge(
            "group flex items-center gap-3 px-4 py-2 hover:bg-white/[0.05] transition-colors",
            onRowClick && "cursor-pointer",
          )}
          onClick={onRowClick ? () => onRowClick(row.original) : undefined}
        >
          {row.getVisibleCells().map((cell) => (
            <span
              key={cell.id}
              className={twMerge(
                "text-sm text-white/80 shrink-0",
                (cell.column.columnDef.meta as { grow?: boolean } | undefined)?.grow &&
                  "min-w-0 flex-1 truncate",
              )}
            >
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </span>
          ))}
          {rowActions.length > 0 && (
            <span className="ml-auto flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              {rowActions.map((action) => {
                const Icon = action.icon
                return (
                  <button
                    key={action.key}
                    aria-label={action.label}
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
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
