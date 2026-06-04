import React from "react"
import { TextInputProps } from "./TextInput"

export interface AddressInputProps {
    value: string
    onChange: (value: string) => void
    onBlur?: () => void
    name?: string
    placeholder?: string
    className?: string
    hasError?: boolean
}

export default function AddressInput({
    value,
    onChange,
    onBlur,
    placeholder,
    className,
    hasError,
}: AddressInputProps
) {
    return (
        <input
            type={"text"}
            name={"street-address"}
            autoComplete={"street-address"}
            autoCapitalize="words"
            value={value}
            maxLength={255}
            placeholder={placeholder}
            onChange={e => onChange(e.target.value)}
            onBlur={onBlur}
            data-error={hasError ? true : undefined}
            className={className}
        />
    )
}