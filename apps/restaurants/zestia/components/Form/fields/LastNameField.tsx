// Form/fields/LastNameField.tsx
import TextInput from "../primitives/TextInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"

export default function LastNameField({ className }: { className?: string }) {
    useRegisterField<string>({
        name: "lastName",
        required: true,
        validate: v => v.trim().length > 0 ? null : "Last name is required.",
        defaultValue: "",
    })

    const { value, setValue, error, clearError, validate } = useField<string>("lastName")

    return (
        <TextInput
            name="lastName"
            autoComplete="family-name"
            placeholder="Last name"
            value={value ?? ""}
            onChange={v => { setValue(v); clearError() }}
            onBlur={validate}
            hasError={!!error}
            className={className}
        />
    )
}