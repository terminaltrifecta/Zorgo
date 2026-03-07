import { cateringInfo, CateringInfo } from "@/lib/catering"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { nameToSlug } from "@/app/utils/nameToSlug"
import Image from "next/image"
import Button from "@/components/Button"

function getAllItems(): CateringInfo[] {
    return (Object.values(cateringInfo).flat() as Partial<CateringInfo>[]).filter(
        (i): i is CateringInfo => "name" in i && typeof i.name === "string"
    )
}

export function generateStaticParams() {
    return getAllItems().map((item) => ({
        slug: nameToSlug(item.name),
    }))
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>
}): Promise<Metadata> {
    const { slug } = await params
    const item = getAllItems().find((i) => nameToSlug(i.name) === slug)
    if (!item) return {}
    return {
        title: `${item.name} | Zestia Greek Street Food`,
        description: item.description.slice(0, 155),
        openGraph: {
            title: item.name,
            description: item.description.slice(0, 155),
            images: item.imageUrl ? [{ url: item.imageUrl }] : [],
        },
    }
}

function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`
}

export default async function CateringItemPage({
    params,
}: {
    params: Promise<{ slug: string }>
}) {
    const { slug } = await params
    const item = getAllItems().find((i) => nameToSlug(i.name) === slug)
    if (!item) notFound()

    const isPackage = item.isPackage
    const hasPriceDiff = item.pricePerPersonExt !== item.pricePerPersonNative

    return (
        <main className="bg-stone-50 min-h-screen">

            {/* Hero */}
            <div className="relative w-full h-[55vh] md:h-[65vh] bg-zestia-red-500 overflow-hidden">
                <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    draggable={false}
                    className="object-cover object-center opacity-60 pointer-events-none"
                />
                {/* gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Title block pinned to bottom of hero */}
                <div className="absolute bottom-0 left-0 right-0 p-8 md:p-12">
                    <h1 className="text-white font-extrabold text-4xl md:text-6xl leading-tight drop-shadow-lg max-w-3xl">
                        {item.name}
                    </h1>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-4xl mx-auto px-6 md:px-12 py-12 space-y-12">

                {/* Pricing row */}
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 bg-white rounded-2xl border border-stone-200 shadow-sm p-6 flex flex-col gap-1">
                        <span className="text-stone-400 text-xs font-semibold uppercase tracking-widest">
                            Website Order
                        </span>
                        <span className="text-zestia-red-500 font-extrabold text-3xl">
                            {formatPrice(item.pricePerPersonNative)}
                        </span>
                        <span className="text-stone-400 text-sm">per person</span>
                    </div>
                    {item.pricePerPersonExt !== 0 && (
                        <div className="flex-1 bg-white rounded-2xl border border-stone-200 shadow-sm p-6 flex flex-col gap-1 opacity-70">
                            <span className="text-stone-400 text-xs font-semibold uppercase tracking-widest">
                                Via EzCater
                            </span>
                            <span className="text-stone-600 font-extrabold text-3xl">
                                {formatPrice(item.pricePerPersonExt)}
                            </span>
                            <span className="text-stone-400 text-sm">per person</span>
                        </div>
                    )}
                </div>

                {item.description && (
                    <div className="space-y-3">
                        <h2 className="text-zestia-red-500 font-extrabold text-xl uppercase tracking-wide">
                            {isPackage ? "What's included" : "About this item"}
                        </h2>
                        <div className="h-[2px] bg-zestia-red-100 w-16" />
                        <p className="text-stone-600 text-lg leading-relaxed whitespace-pre-line">
                            {item.description}
                        </p>
                    </div>
                )}



                <div className="flex flex-col sm:flex-row gap-4 pt-2">
                    <div className="w-full sm:w-64">
                        <Button
                            text="Place your order"
                            url="https://zestia.craverapp.com/"
                        />
                    </div>

                </div>

                <div>
                    <h3 className="font-normal text-zestia-gray-500 text-[1.5vh] italic whitespace-pre-line">
                        {`   *minimum party size of 10. contact to inquire about our volume discounts\n*questions about catering or have a special request? contact any of our stores and we'll work to accomodate you!`}

                    </h3>
                </div>


            </div>
        </main>
    )
}