"use client"

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"

export type FieldListboxOption = {
  value: string
  label: string
  color?: string
  avatarUrl?: string | null
  sublabel?: string
}

type Props = {
  value: string | null
  onChange: (next: string | null) => void
  options: FieldListboxOption[]
  // Static trigger text — for bulk-edit triggers where there's no single
  // "current" value to show. Omit to display the selected option (or "—").
  label?: string
}

function Avatar({ url, label }: { url?: string | null; label: string }) {
  if (url) return <img src={url} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-full shrink-0 object-cover" />
  return (
    <span className="w-5 h-5 rounded-full bg-white/10 shrink-0 flex items-center justify-center text-white/50 text-xs font-medium">
      {label[0]?.toUpperCase()}
    </span>
  )
}

export function FieldListbox({ value, onChange, options, label }: Props) {
  const current = options.find((o) => o.value === value)
  const hasAvatar = current && "avatarUrl" in current

  return (
    <Listbox value={value} onChange={onChange}>
      <div className="relative">
        <ListboxButton
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-opacity hover:opacity-80"
          style={!label && current?.color ? {
            color: current.color,
            backgroundColor: `${current.color}1a`,
            border: `1px solid ${current.color}40`,
          } : { color: "rgb(255 255 255 / 0.5)", border: "1px solid rgb(255 255 255 / 0.1)" }}
        >
          {label ?? (
            <>
              {hasAvatar && <Avatar url={current.avatarUrl} label={current.label} />}
              {current?.label ?? "—"}
            </>
          )}
        </ListboxButton>
        <ListboxOptions
          anchor="bottom start"
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
          className="z-10 min-w-44 rounded-xl border border-white/10 bg-darkerBg py-1 shadow-lg focus:outline-none [--anchor-gap:24px]"
        >
          {options.map((opt) => (
            <ListboxOption
              key={opt.value}
              value={opt.value}
              className="cursor-pointer px-3 py-2 text-xs hover:bg-white/5 transition-colors flex items-center gap-2"
            >
              {opt.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />}
              {"avatarUrl" in opt && <Avatar url={opt.avatarUrl} label={opt.label} />}
              <span style={opt.color ? { color: opt.color } : { color: "rgb(255 255 255 / 0.8)" }}>
                {opt.label}
              </span>
              {opt.sublabel && <span className="text-white/30 ml-auto">{opt.sublabel}</span>}
            </ListboxOption>
          ))}
        </ListboxOptions>
      </div>
    </Listbox>
  )
}
