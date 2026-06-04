import useField from "../hooks/useField"

export default function FieldError({ name }: { name: string }) {
    const { error } = useField(name)
    if (!error) return null
    return <span data-field-error={name}>{error}</span>
}