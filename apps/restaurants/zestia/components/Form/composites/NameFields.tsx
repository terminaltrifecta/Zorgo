// Form/composites/NameFields.tsx
// Groups FirstNameField + LastNameField visually.
// Both register independently so firstName/lastName are
// accessible as top-level keys anywhere in the same form.
import FirstNameField from "../fields/FirstNameField"
import LastNameField from "../fields/LastNameField"
import useField from "../hooks/useField"

export default function NameFields({ className }: { className?: string }) {
    // read errors for both so the composite can surface them
    const { error: firstError } = useField<string>("firstName")
    const { error: lastError } = useField<string>("lastName")

    return (
        <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
            <FirstNameField className={className} />
            {firstError && <span data-field-error="firstName">{firstError}</span>}
            <LastNameField className={className} />
            {lastError && <span data-field-error="lastName">{lastError}</span>}
        </fieldset>
    )
}