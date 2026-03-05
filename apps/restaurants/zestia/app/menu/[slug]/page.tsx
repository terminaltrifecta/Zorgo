// /menu/[slug]/page.tsx
import { items } from "@/lib/menu"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { nameToSlug } from "@/app/utils/nameToSlug"
import Image from "next/image"
import Button from "@/components/Button"

type MenuItem = {
    name: string
    ingredients: string
    notes: string
    price: number
    image: string
}

function getAllItems(): MenuItem[] {
    return (Object.values(items).flat() as Partial<MenuItem>[]).filter(
        (i): i is MenuItem => "name" in i && typeof i.name === "string"
    )
}

function seededRandom(seed: string): number {
    let hash = 0
    for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
    }
    return hash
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
        title: item.name,
        description: `Ingredients: ${item.ingredients}`,
    }
}

export default async function MenuItemPage({
    params,
}: {
    params: Promise<{ slug: string }>
}) {
    const { slug } = await params
    const item = getAllItems().find((i) => nameToSlug(i.name) === slug)
    if (!item) notFound()

    const formattedPrice = `$${(item!.price / 100).toFixed(2)} + tax`
    const aboutIndex = (seededRandom(slug) % 6) + 1
    const aboutImage = `/images/about${aboutIndex}.jpg`

    return (
        <main>
            <div className="relative w-full md:min-h-screen md:flex md:items-center md:justify-center">
                {/* Background image (desktop only) */}
                <div className="hidden md:block absolute inset-0 z-0">
                    <Image
                        src={aboutImage}
                        alt="background"
                        fill
                        className="object-cover pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-black/30" />
                </div>

                {/* Card */}
                <div
                    className="
            relative z-10
            md:rounded-3xl md:overflow-hidden
            md:max-w-2xl md:w-full md:mx-8
            flex flex-col
            md:m-8
          "
                    style={{
                        boxShadow: `
              0 2px 4px rgba(0,0,0,0.08),
              0 8px 16px rgba(0,0,0,0.12),
              0 24px 48px rgba(0,0,0,0.20),
              0 48px 80px rgba(0,0,0,0.15),
              inset 0 1px 0 rgba(255,255,255,0.8)
            `,
                    }}
                >
                    {/* Item name */}
                    <div
                        className="bg-white p-4 text-zestia-red-500 font-light text-[6vh] leading-tight"
                        style={{
                            borderBottom: "1px solid rgba(0,0,0,0.06)",
                            boxShadow: "inset 0 -1px 0 rgba(255,255,255,0.9)",
                        }}
                    >
                        {item.name}
                    </div>

                    {/* Item image */}
                    <div
                        className="relative h-[60vh] overflow-hidden"
                        style={{
                            boxShadow:
                                "inset 0 4px 12px rgba(0,0,0,0.25), inset 0 -4px 12px rgba(0,0,0,0.15)",
                        }}
                    >
                        <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            className="object-cover object-top pointer-events-none"
                        />
                        {/* Inset vignette overlay for depth */}
                        <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                                background:
                                    "radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.18) 100%)",
                            }}
                        />
                    </div>

                    {/* Ingredients */}
                    <div
                        className="bg-white text-zestia-red-500 font-bold text-[4vh] leading-tight p-5"
                        style={{
                            borderTop: "1px solid rgba(0,0,0,0.06)",
                            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.9)",
                        }}
                    >
                        {item.ingredients}
                    </div>

                    {/* Price */}
                    <div className="bg-white text-end px-16 text-zestia-gray-500 text-[3vh]">
                        {formattedPrice}
                    </div>

                    {/* Button */}
                    <div className="bg-white p-6">
                        <Button text={"Add to Cart"} url={"https://zestia.craverapp.com/"} />
                    </div>
                </div>
            </div>
        </main>
    )
}