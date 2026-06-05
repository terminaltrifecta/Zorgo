//Form/primitives/TimeInput.tsx
import { PrimitiveProps } from "../interfaces"

export interface TimeInputProps extends PrimitiveProps<string> {
    min?: string
    max?: string
}

export default function TimeInput({
    value,
    onChange,
    onBlur,
    min,
    max,
    name,
    className,
    hasError,
}: TimeInputProps) {
    return (
        <input
            type="time"
            name={name}
            value={value}
            min={min}
            max={max}
            onChange={e => onChange ? onChange(e.target.value) : undefined}
            onBlur={onBlur ? () => onBlur() : undefined}
            data-error={hasError ? true : false}
            className={className}
        />
    )
}
