import { PrimitiveProps } from "../interfaces"

export interface DropdownProps extends PrimitiveProps<string> {
    options: string[]
}

export default function Dropdown({ name, value, onChange, onBlur, options, className, hasError }: DropdownProps) {
    return (
        <select
            name={name}
            value={value ?? ""}
            onChange={e => onChange?.(e.target.value)}
            onBlur={onBlur}
            data-error={hasError || undefined}
            className={className}
        >
            <option value="" disabled>Select an option</option>
            {options.map(option => (
                <option key={option} value={option}>{option}</option>
            ))}
        </select>
    )
}