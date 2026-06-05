// Form/interfaces.ts

export interface PrimitiveProps<T = unknown> {
    name?: string
    value?: T
    onChange?: (value: T) => void
    onBlur?: () => void
    placeholder?: string
    autoComplete?: string
    type?: string
    min?: string | number
    max?: string | number
    step?: string | number
    disabled?: boolean
    className?: string
    hasError?: boolean
}

export interface FieldProps<T = unknown> extends PrimitiveProps<T> {
    name: string
    label?: string
    required?: boolean
    showLabel?: boolean
    showError?: boolean
    outerClassName?: string
    labelClassName?: string
    errorClassName?: string
}

export interface CompositeProps extends Omit<FieldProps, "name"> {
    name?: string
}