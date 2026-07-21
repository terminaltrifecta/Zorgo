import { Check } from "iconoir-react"

export function Checkbox({
  checked,
  indeterminate,
  onToggle,
}: {
  checked: boolean
  indeterminate?: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={`flex h-full w-full items-center justify-center transition-colors ${
        checked || indeterminate ? "" : "group/checkbox"
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          checked
            ? "bg-white/10 border-white/20"
            : indeterminate
              ? "bg-white/10 border-white/20"
              : "border-white/20 group-hover/checkbox:border-white/20"
        }`}
      >
        {checked && <Check className="w-2.5 h-2.5 text-white" />}
        {!checked && indeterminate && <span className="w-2 h-px bg-white rounded-full" />}
      </span>
    </button>
  )
}
