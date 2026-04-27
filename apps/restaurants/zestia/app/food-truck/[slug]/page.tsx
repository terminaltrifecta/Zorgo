import { packages, FoodTruckPackageInfo } from "@/lib/foodTruck"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { menuItemNameToSlug } from "@terminaltrifecta/zorgo"
import Image from "next/image"
import Button from "@/components/Button"
import Form from "../../../components/Form"
import { foodTruckInfo } from "@/lib/foodTruck"
import PricingBreakdown from "./components/PricingBreakdown"
import BookingCalculator from "./components/BookingCalculator"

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
        description: `${item.name} — ${item.description}. $${item.basePricePerPerson}/person.`,
        openGraph: {
            title: `${item.name} | Zestia Food Truck`,
            description: `${item.description} · $${item.basePricePerPerson} per person`,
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

    const includedItems = item.description.split(",").map((s) => s.trim())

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
            <div className="w-[90vw] mx-auto py-8 space-y-12">

                {/* Description above the grid */}
                <p className="text-stone-600 text-lg leading-relaxed whitespace-pre-line">
                    {item.description}
                </p>

                {/* Two-column grid on md+ */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 items-start">

                    {/* Left: what's included + add-ons */}
                    <div className="space-y-4">
                        <h2 className="text-zestia-red-500 font-extrabold text-3xl uppercase tracking-wide">
                            What's Included
                        </h2>

                        <ul className="list-disc list-inside">
                            {item.includes.map((include) => (
                                <p className="text-stone-600 text-lg leading-relaxed whitespace-pre-line"
                                    key={include.item}>{include.item}</p>
                            ))}
                        </ul>

                        <h2 className="text-zestia-red-500 font-extrabold text-3xl uppercase tracking-wide">
                            Add-Ons
                        </h2>
                        <ul className="list-disc list-inside">
                            {foodTruckInfo.addOns.map((addOn) => (
                                <p className="text-stone-600 text-lg leading-relaxed whitespace-pre-line"
                                    key={addOn.item}>{addOn.item} - ${addOn.pricePerPerson / 100} per person</p>
                            ))}
                        </ul>
                    </div>

                    {/* Right: pricing breakdown */}
                    <div className="space-y-6">
                        <h2 className="text-zestia-red-500 font-extrabold text-3xl uppercase tracking-wide">
                            How much does it cost?
                        </h2>
                        <PricingBreakdown item={item} meta={foodTruckInfo.meta} />
                    </div>

                </div>

                {/* Full-width calculator below the grid */}
                <BookingCalculator item={item} addOns={foodTruckInfo.addOns} meta={foodTruckInfo.meta} />

                {/* Full-width form */}
                <Form category="Food Truck Inquiry" title={"Ready to book our food truck?"} subtitle="Give us some details! We'll get back to you as soon as possible." allowAttachments={false} />

            </div>


        </main>
    )
}
