// Form/primitives/RadioInput.tsx

// for selecting one of two or three options

export interface RadioOption {
    label: string
    value: string
}

export interface RadioInputProps {
    options: RadioOption[]
    value: string
    onChange: (value: string) => void
    name?: string
    className?: string
    optionClassName?: string
    hasError?: boolean
}

export default function RadioInput({
    options,
    value,
    onChange,
    name,
    className,
    optionClassName,
    hasError,
}: RadioInputProps) {
    return (
        <div role="radiogroup" data-error={hasError ? true : undefined} className={className}>
            {options.map(opt => (
                <label key={opt.value} className={optionClassName}>
                    <input
                        type="radio"
                        name={name}
                        value={opt.value}
                        checked={value === opt.value}
                        onChange={() => onChange(opt.value)}
                    />
                    {opt.label}
                </label>
            ))}
        </div>
    )
}