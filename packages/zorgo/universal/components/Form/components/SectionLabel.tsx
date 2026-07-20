export default function SectionLabel({
    label,
    className,
}: {
    label: string;
    className?: string;
}) {
    return (
        <h2 className={className}>
            {label}
        </h2>
    )
}