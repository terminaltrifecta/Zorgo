// Form/primitives/NumberInput.tsx
export interface NumberInputProps {
    value: number
    onChange: (value: number) => void
    onBlur?: () => void
    name?: string
    min?: number
    max?: number
    className?: string
    hasError?: boolean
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
            onChange={e => onChange(Number(e.target.value))}
            onBlur={onBlur}
            data-error={hasError ? true : undefined}
            className={className}
        />
    )
}