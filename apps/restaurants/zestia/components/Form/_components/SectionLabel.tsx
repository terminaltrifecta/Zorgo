export default function SectionLabel({ label, badge }: { label: string; badge?: string }) {
    return (
        <div className="flex-1">
            <h2>
                {label}
                {badge && <span className="ml-2">{badge}</span>}
            </h2>
        </div>
    )
}

