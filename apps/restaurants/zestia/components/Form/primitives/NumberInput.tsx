// Form/primitives/NumberInput.tsx
import { PrimitiveProps } from "../interfaces"

export interface NumberInputProps extends PrimitiveProps<number> {
    min?: number
    max?: number
}

export default function NumberInput({
    value,
    onChange,
    onBlur,
    name,
    min,
    max,
    className,
    hasError,
}: NumberInputProps) {
    return (
        <input
            type="number"
            name={name}
            value={value}
            min={min}
            max={max}
            onChange={e => onChange ? onChange(Number(e.target.value)) : undefined}
            onBlur={onBlur ? () => onBlur() : undefined}
            data-error={hasError ? true : undefined}
            className={className}
        />
    )
}