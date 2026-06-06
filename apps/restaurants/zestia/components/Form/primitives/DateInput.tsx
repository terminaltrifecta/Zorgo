import { PrimitiveProps } from "../interfaces"


export default function DateInput({
    value,
    onChange,
    onBlur,
    min,
    name,
    className,
    hasError,
}: PrimitiveProps<string>) {
    return (
        <input
            type="date"
            name={name}
            value={value ?? ""}
            min={min}
            onChange={e => onChange ? onChange(e.target.value) : undefined}
            onBlur={onBlur ? () => onBlur() : undefined}
            data-error={hasError ? true : undefined}
            className={className}
        />
    )
}
