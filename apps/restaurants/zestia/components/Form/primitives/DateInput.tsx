import { inputClass, nativePickerInputClass } from "../constants"

export interface NativeDateInputProps {
    value: string
    onChange: (value: string) => void
    onBlur?: () => void
    min?: string
    name?: string
    className?: string
    hasError?: boolean
}

export default function NativeDateInput({
    value,
    onChange,
    onBlur,
    min,
    name,
    className,
    hasError,
}: NativeDateInputProps) {
    return (
        <input
            type="date"
            name={name}
            value={value}
            min={min}
            onChange={e => onChange(e.target.value)}
            onBlur={onBlur}
            data-error={hasError ? true : undefined}
            className={`${inputClass} ${nativePickerInputClass} ${hasError ? "border-zestia-red-500" : ""} ${className ?? ""}`}
        />
    )
}
