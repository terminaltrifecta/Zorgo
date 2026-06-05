// Form/primitives/TextInput.tsx
// Unstyled primitive — no register, no store. Pure controlled input.
import React from "react"
import { PrimitiveProps } from "../interfaces"

export interface TextInputProps extends PrimitiveProps<string> {
    inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
    maxLength?: number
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
            onChange={e => onChange ? onChange(e.target.value) : undefined}
            onBlur={onBlur ? () => onBlur() : undefined}
            data-error={hasError ? true : false}
            className={className}
        />
    )
}