// used with a field component to label the field
// has red star to indicate required or not

export default function FieldLabel({ children, required, className, requiredClassName }: { children: React.ReactNode; required?: boolean; className?: string; requiredClassName?: string }) {
    return (
        <label className={className}>
            {children}
            {required && <span className={requiredClassName}>*</span>}
        </label>
    )
}