import TextInput from "../primitives/TextInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"

function validateEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default function EmailField({ className }: { className?: string }) {
    useRegisterField<string>({
        name: "email",
        required: true,
        validate: (v) => {
            const trimmed = v.trim()
            if (trimmed.length === 0) return "Email is required."
            if (!validateEmail(trimmed)) return "Please enter a valid email address."
            return null
        },
        defaultValue: "",
    })

    const { value, setValue, error, clearError, validate } = useField<string>("email")

    return (
        <TextInput
            name="email"
            autoComplete="email"
            placeholder="Email"
            value={value ?? ""}
            onChange={v => { setValue(v); clearError() }}
            onBlur={validate}
            hasError={!!error}
            className={className}
        />
    )
}