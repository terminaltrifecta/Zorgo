import { PrimitiveProps } from "../interfaces"

export interface AddressInputProps extends PrimitiveProps<string> {
    maxLength?: number
}

export default function AddressInput({
    value,
    onChange,
    onBlur,
    name,
    placeholder,
    autoComplete,
    maxLength,
    className,
    hasError,
}: AddressInputProps
) {
    return (
        <input
            type={"text"}
            name={name ?? "street-address"}
            autoComplete={autoComplete ?? "street-address"}
            autoCapitalize="words"
            value={value ?? ""}
            maxLength={maxLength ?? 255}
            placeholder={placeholder ?? "Search for a venue or enter an address…"}
            onChange={e => onChange ? onChange(e.target.value) : undefined}
            onBlur={onBlur ? () => onBlur() : undefined}
            data-error={hasError ? true : undefined}
            className={className}
        />
    )
}