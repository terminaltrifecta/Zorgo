// Form/interfaces.ts

// what gets passed DOWN to a raw <input> — used internally by fields
export interface InputProps<T = unknown> {
    name?: string
    value: T
    onChange: (value: T) => void
    onBlur?: () => void
    placeholder?: string
    autoComplete?: string
    type?: string
    min?: string | number
    max?: string | number
    step?: string | number
    disabled?: boolean
    hasError: boolean
    className?: string
}

export const fieldDefaults: Pick<
    FieldProps,
    | "required"
    | "showLabel"
    | "showError"
    | "fieldClassName"
    | "containerClassName"
    | "fieldLabelClassName"
    | "fieldErrorClassName"
    | "fieldAsteriskClassName"
    | "disabled"
    | "initialValue"
> = {
    required: true,
    showLabel: true,
    showError: true,
    fieldClassName: "flex-1",
    containerClassName: "flex flex-col",
    fieldLabelClassName: "flex-1",
    fieldErrorClassName: "flex-1",
    fieldAsteriskClassName: "text-red-500",
    disabled: false,
    initialValue: "",
}

// what gets passed INTO a field from a composite or call site
// no value/onChange — the field owns those via useField
export interface FieldProps<T = unknown> {
    fieldId: string
    label?: string
    required: boolean
    showLabel: boolean
    showError: boolean
    fieldClassName: string // tailwind class name
    containerClassName: string // container label + field + error
    fieldLabelClassName: string
    fieldErrorClassName: string
    fieldAsteriskClassName: string
    disabled: boolean
    placeholder?: string
    autoCompleteType?: string
    initialValue?: T,
    requiredText?: string
}

// composite just forwards FieldProps, name is optional
export interface CompositeProps extends FieldProps {
    name?: string
}