export default function Header({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="flex-1">
            <h1>
                {title}
            </h1>
            <p>
                {subtitle}
            </p>
        </div>
    )
}

