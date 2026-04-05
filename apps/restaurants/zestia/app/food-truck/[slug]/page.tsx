import { packages, FoodTruckPackageInfo } from "@/lib/foodTruck"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { menuItemNameToSlug } from "@zorgo"
import Image from "next/image"
import Button from "@/components/Button"
import Form from "../../../components/Form"

export async function generateStaticParams() {
    return packages.map((pkg) => ({ slug: menuItemNameToSlug(pkg.name) }))
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>
}): Promise<Metadata> {
    const { slug } = await params
    const item = packages.find((p) => menuItemNameToSlug(p.name) === slug)
    if (!item) return {}
    return {
        title: `${item.name} Food Truck Package | Zestia Greek Street Food`,
        description: `${item.name} — ${item.availableItems}. $${item.dollarsPerPerson}/person.`,
        openGraph: {
            title: `${item.name} | Zestia Food Truck`,
            description: `${item.availableItems} · $${item.dollarsPerPerson} per person`,
            images: item.image ? [{ url: item.image }] : [],
        },
        alternates: { canonical: `/food-truck/${slug}` },
    }
}

export default async function FoodTruckPackagePage({
    params,
}: {
    params: Promise<{ slug: string }>
}) {
    const { slug } = await params
    const item = packages.find((p) => menuItemNameToSlug(p.name) === slug)
    if (!item) notFound()

    const includedItems = item.availableItems.split(",").map((s) => s.trim())

    return (
        <main className="bg-stone-50 min-h-screen">

            {/* Hero */}
            <div className="relative w-full aspect-square max-h-[70vh] bg-stone-500 overflow-hidden">
                <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    draggable={false}
                    className="object-cover object-center opacity-60 pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-8 md:p-12">

                    <h1 className="text-white font-extrabold text-4xl md:text-6xl leading-tight drop-shadow-lg max-w-3xl">
                        Food Truck {item.name}
                    </h1>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-4xl mx-auto px-6 md:px-12 py-12 space-y-12">

                {/* Unified pricing card */}
                <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-end gap-6 sm:gap-12">

                        {/* Per-person price — visually dominant */}
                        <div className="flex flex-col gap-1">
                            <span className="text-stone-400 text-xs font-semibold uppercase tracking-widest">
                                Price per person
                            </span>
                            <span className="text-zestia-red-500 font-extrabold text-5xl">
                                ${item.dollarsPerPerson}
                            </span>
                            <span className="text-stone-400 text-sm">minimum 10 guests</span>
                        </div>

                        <div className="hidden sm:block w-px self-stretch bg-stone-100" />

                        {/* Rental details */}
                        <div className="flex flex-col sm:flex-row gap-6 sm:gap-10">
                            <div className="flex flex-col gap-1">
                                <span className="text-stone-400 text-xs font-semibold uppercase tracking-widest">
                                    Truck rental
                                </span>
                                <span className="text-stone-800 font-extrabold text-2xl">$350</span>
                                <span className="text-stone-400 text-sm">first 3 hours</span>
                            </div>
                            <div className="flex flex-col gap-1">
                                <span className="text-stone-400 text-xs font-semibold uppercase tracking-widest">
                                    Additional hours
                                </span>
                                <span className="text-stone-800 font-extrabold text-2xl">
                                    $150
                                    <span className="text-stone-400 font-normal text-base">/hr</span>
                                </span>
                                <span className="text-stone-400 text-sm">after 3 hrs</span>
                            </div>
                            <div className="flex flex-col gap-1">
                                <span className="text-stone-400 text-xs font-semibold uppercase tracking-widest">
                                    Drinks add-on
                                </span>
                                <span className="text-stone-800 font-extrabold text-2xl">
                                    $2
                                    <span className="text-stone-400 font-normal text-base">/person</span>
                                </span>
                                <span className="text-stone-400 text-sm">optional</span>
                            </div>
                        </div>
                    </div>

                    <div className="h-px bg-stone-100" />
                    <p className="text-stone-400 text-sm">
                        $1,700 minimum booking required for food truck rental.
                    </p>
                </div>

                {/* What's included */}
                <div className="space-y-4">
                    <h2 className="text-zestia-red-500 font-extrabold text-xl uppercase tracking-wide">
                        What's included
                    </h2>
                    <div className="h-[2px] bg-zestia-red-100 w-16" />
                    <ul className="space-y-3">
                        {includedItems.map((i) => (
                            <li key={i} className="flex items-center gap-3 text-stone-700 text-lg">
                                <span className="w-2 h-2 rounded-full bg-zestia-red-500 shrink-0" />
                                {i}
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Why Zestia */}
                <div className="space-y-4">
                    <h2 className="text-zestia-red-500 font-extrabold text-xl uppercase tracking-wide">
                        Metro Detroit's best food truck
                    </h2>
                    <div className="h-[2px] bg-zestia-red-100 w-16" />
                    <p className="text-stone-600 text-lg leading-relaxed">
                        Why was Zestia voted the best food truck in Metro Detroit? With the same commitment to quality and freshness as our brick-and-mortar locations, our food truck is your convenient solution for satisfying cravings on the move — bringing authentic Greek street food straight to your event.
                    </p>
                    <p className="text-stone-600 text-lg leading-relaxed">
                        Every item is made with fresh, hand-crafted ingredients. Gluten-friendly, keto, and vegan-friendly options available. Whether it's a corporate lunch, private party, or community event, we make it easy to feed a crowd without compromising on flavor.
                    </p>
                </div>

                < Form category="Food Truck Inquiry" title={"Ready to book our food truck?"} subtitle="Give us some details! We'll get back to you as soon as possible." allowAttachments={false} />


            </div>


        </main>
    )
}
