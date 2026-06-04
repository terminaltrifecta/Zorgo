import useField from "../hooks/useField"

export default function FieldError({ name, className }: { name: string, className?: string }) {
    const { error } = useField(name)
    if (!error) return null
    return <span data-field-error={name} className={className}>{error}</span>
}