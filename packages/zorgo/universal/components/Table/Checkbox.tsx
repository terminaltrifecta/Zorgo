import { Check } from "iconoir-react"

export function Checkbox({
  checked,
  indeterminate,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean
  indeterminate?: boolean
  disabled?: boolean
  label?: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate && !checked ? "mixed" : checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        // The row is usually the click target; without this the checkbox would toggle
        // a second time through the row handler and cancel itself out.
        e.stopPropagation()
        onToggle()
      }}
      className={`flex h-full w-full items-center justify-center transition-colors ${
        disabled ? "cursor-not-allowed opacity-25" : checked || indeterminate ? "" : "group/checkbox"
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          checked || indeterminate
            ? "bg-white/10 border-white/20"
            : "border-white/20 group-hover/checkbox:border-white/40"
        }`}
      >
        {checked && <Check className="w-2.5 h-2.5 text-white" />}
        {!checked && indeterminate && <span className="w-2 h-px bg-white rounded-full" />}
      </span>
    </button>
  )
}
