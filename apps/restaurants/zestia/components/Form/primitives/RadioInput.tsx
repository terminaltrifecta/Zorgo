// Form/primitives/RadioInput.tsx

// for selecting one of two or three options

export interface RadioOption {
    label: string
    value: string
}

export type RadioOptionClassName =
    | string
    | ((option: RadioOption, checked: boolean) => string | undefined)

export interface RadioInputProps {
    options: RadioOption[]
    value: string
    onChange: (value: string) => void
    name?: string
    className?: string
    optionClassName?: RadioOptionClassName
    labelClassName?: RadioOptionClassName
    hasError?: boolean
}

function resolveOptionClass(
    className: RadioOptionClassName | undefined,
    option: RadioOption,
    checked: boolean,
): string | undefined {
    if (!className) return undefined
    return typeof className === "function" ? className(option, checked) : className
}

export default function RadioInput({
    options,
    value,
    onChange,
    name,
    className,
    optionClassName,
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
                        className={resolveOptionClass(optionClassName, opt, checked)}
                    >
                        <input
                            type="radio"
                            name={name}
                            value={opt.value}
                            checked={checked}
                            onChange={() => onChange(opt.value)}
                            className="accent-zestia-red-500 w-4 h-4 shrink-0"
                        />
                        <span className={resolveOptionClass(labelClassName, opt, checked)}>
                            {opt.label}
                        </span>
                    </label>
                )
            })}
        </div>
    )
}