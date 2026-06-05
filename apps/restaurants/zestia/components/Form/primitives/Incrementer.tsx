import { PrimitiveProps } from "../interfaces"

// primitives/Incrementer.tsx
export interface IncrementerProps extends PrimitiveProps<number> {
    min?: number
    max?: number
    step?: number
}

export default function Incrementer({ value = 0, onChange, min, max, step = 1, disabled, className, hasError }: IncrementerProps) {
    const dec = () => { if (min === undefined || value - step >= min) onChange?.(value - step) }
    const inc = () => { if (max === undefined || value + step <= max) onChange?.(value + step) }

    return (
        <div className={className} data-error={hasError || undefined}>
            <button type="button" onClick={dec} disabled={disabled || value === min}>-</button>
            <span>{value}</span>
            <button type="button" onClick={inc} disabled={disabled || value === max}>+</button>
        </div>
    )
}   