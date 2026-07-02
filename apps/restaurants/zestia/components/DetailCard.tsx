export default function DetailCard(
    {
        header,
        items
    }: {
        header: string
        items: { itemHeader: string, itemDescription: string }[]
    }) {
    return (
        <div className="w-full space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                {header}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {items.map((i, index) => (
                    <div key={index} className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                        <p className="font-bold text-stone-800">{i.itemHeader}</p>
                        <p className="text-sm text-stone-500 leading-relaxed">
                            {i.itemDescription}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    )
}
