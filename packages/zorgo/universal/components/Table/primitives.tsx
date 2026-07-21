import React from "react"
import { twMerge } from "tailwind-merge"

type Mode = "compact" | "default" | "spacious"

const paddingByMode: Record<Mode, string> = {
  compact: "px-3 py-2",
  default: "px-4 py-3",
  spacious: "px-6 py-4",
}

export function TableContainer({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={twMerge("rounded-xl border border-white/10 overflow-hidden", className)}>
      {children}
    </div>
  )
}

interface TableHeaderProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  mode?: Mode
  sorted?: "asc" | "desc" | false
  onClick?: React.MouseEventHandler<HTMLTableCellElement>
  children: React.ReactNode
}

export function TableHeader({ mode = "default", sorted, onClick, children, className, ...props }: TableHeaderProps) {
  return (
    <th
      className={twMerge(
        paddingByMode[mode],
        "text-left text-xs font-semibold uppercase tracking-wide text-white/40 select-none",
        onClick && "cursor-pointer hover:text-white/60 transition-colors",
        className,
      )}
      onClick={onClick}
      {...props}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {sorted === "asc" && <span className="text-white/60">↑</span>}
        {sorted === "desc" && <span className="text-white/60">↓</span>}
      </span>
    </th>
  )
}

interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  index?: number
  clickable?: boolean
  children: React.ReactNode
}

export function TableRow({ index, clickable, children, className, ...props }: TableRowProps) {
  const isOdd = typeof index === "number" && index % 2 !== 0
  return (
    <tr
      className={twMerge(
        "group transition-colors",
        isOdd ? "bg-white/[0.02]" : "bg-transparent",
        "hover:bg-white/[0.05]",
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

export function TableCell({ mode = "default", children, className, ...props }: TableCellProps) {
  return (
    <td
      className={twMerge(
        paddingByMode[mode],
        "text-sm text-white/80 align-middle",
        className,
      )}
      {...props}
    >
      {children}
    </td>
  )
}

interface PaginationProps {
  page: number
  pageCount: number
  onPrev: () => void
  onNext: () => void
}

export function Pagination({ page, pageCount, onPrev, onNext }: PaginationProps) {
  return (
    <div className="flex items-center justify-end gap-4 px-4 py-3 border-t border-white/10 text-sm text-white/60">
      <button
        onClick={onPrev}
        disabled={page <= 1}
        className="px-3 py-1 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      >
        Prev
      </button>
      <span>
        Page {page} of {pageCount}
      </span>
      <button
        onClick={onNext}
        disabled={page >= pageCount}
        className="px-3 py-1 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      >
        Next
      </button>
    </div>
  )
}

interface BulkBarProps {
  count: number
  onClear: () => void
  children: React.ReactNode
}

export function BulkBar({ count, onClear, children }: BulkBarProps) {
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

export function EmptyState({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-white/40 text-sm">
      {children ?? "No results"}
    </div>
  )
}
