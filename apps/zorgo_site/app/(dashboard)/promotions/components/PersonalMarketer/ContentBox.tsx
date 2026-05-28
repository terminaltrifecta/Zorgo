export default function Content({ subtitle, children }: { subtitle: string; children: React.ReactNode }) {
    return (
        <>
            <div className="flex flex-col gap-2">
                <div className="text-white/60 text-2xl font-semibold">
                    {subtitle}
                </div>
                {children}
            </div>
        </>
    )
}