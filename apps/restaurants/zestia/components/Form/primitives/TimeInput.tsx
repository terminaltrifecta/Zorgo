import { inputClass, nativePickerInputClass } from "../constants"

export interface NativeTimeInputProps {
    value: string
    onChange: (value: string) => void
    onBlur?: () => void
    min?: string
    max?: string
    name?: string
    className?: string
    hasError?: boolean
}

export default function NativeTimeInput({
    value,
    onChange,
    onBlur,
    min,
    max = "23:59",
    name,
    className,
    hasError,
}: NativeTimeInputProps) {
    return (
        <input
            type="time"
            name={name}
            value={value}
            min={min}
            max={max}
            onChange={e => onChange(e.target.value)}
            onBlur={onBlur}
            data-error={hasError ? true : undefined}
            className={`${inputClass} ${nativePickerInputClass} ${hasError ? "border-zestia-red-500" : ""} ${className ?? ""}`}
        />
    )
}
