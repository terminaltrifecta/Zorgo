// Form/primitives/TextInput.tsx
// Unstyled primitive — no register, no store. Pure controlled input.
import React from "react"

export interface TextInputProps {
    value: string
    onChange: (value: string) => void
    onBlur?: () => void
    name?: string
    autoComplete?: string
    placeholder?: string
    inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
    maxLength?: number
    className?: string
    hasError?: boolean
}

export default function TextInput({
    value,
    onChange,
    onBlur,
    name,
    autoComplete,
    placeholder,
    inputMode,
    maxLength,
    className,
    hasError,
}: TextInputProps) {
    return (
        <input
            type="text"
            name={name}
            autoComplete={autoComplete}
            inputMode={inputMode}
            value={value}
            maxLength={maxLength}
            placeholder={placeholder}
            onChange={e => onChange(e.target.value)}
            onBlur={onBlur}
            data-error={hasError ? true : undefined}
            className={className}
        />
    )
}