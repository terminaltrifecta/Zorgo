// Form/fields/FirstNameField.tsx
import TextInput from "../primitives/TextInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"

export default function FirstNameField({ className }: { className?: string }) {
    useRegisterField<string>({
        name: "firstName",
        required: true,
        validate: v => v.trim().length > 0 ? null : "First name is required.",
        defaultValue: "",
    })

    const { value, setValue, error, clearError, validate } = useField<string>("firstName")

    return (
        <TextInput
            name="firstName"
            autoComplete="given-name"
            placeholder="First name"
            value={value ?? ""}
            onChange={v => { setValue(v); clearError() }}
            onBlur={validate}
            hasError={!!error}
            className={className}
        />
    )
}