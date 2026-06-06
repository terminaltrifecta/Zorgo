// Form/primitives/RadioInput.tsx
import { PrimitiveProps } from "../interfaces"
// for selecting one of two or three options

// single choice
export interface RadioOption {
    label: string
    value: string
}

export interface RadioInputProps extends PrimitiveProps<string> {
    options: RadioOption[]
    unselectedOptionClassName?: string
    selectedOptionClassName?: string
    labelClassName?: string
}


export default function RadioInput({
    options,
    value,
    onChange,
    name,
    className,
    unselectedOptionClassName,
    selectedOptionClassName,
    labelClassName,
    hasError,
}: RadioInputProps) {
    return (
        <div role="radiogroup" data-error={hasError ? true : undefined} className={className}>
            {options.map(opt => {
                const checked = value === opt.value
                return (
                    <label
                        key={opt.value}
                        className={checked ? selectedOptionClassName : unselectedOptionClassName}
                    >
                        <input
                            type="radio"
                            name={name}
                            value={opt.value}
                            checked={checked}
                            onChange={() => onChange ? onChange(opt.value) : undefined}
                            className="accent-zestia-red-500 w-4 h-4 shrink-0"
                        />
                        <span className={labelClassName}>
                            {opt.label}
                        </span>
                    </label>
                )
            })}
        </div>
    )
}