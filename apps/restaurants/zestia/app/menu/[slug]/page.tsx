// /menu/[slug]/page.tsx
import { items } from "@/lib/menu"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { nameToSlug } from "@/app/utils/nameToSlug"
import Image from "next/image"
import Button from "@/components/Button"
import { format } from "path"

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
                <div className="hidden md:block absolute inset-0 z-0">
                    <Image
                        src={aboutImage}
                        alt="background"
                        fill
                        className="object-cover pointer-events-none"
                    />
                    {/* Optional dark scrim so the widget pops */}
                    <div className="absolute inset-0 bg-black/30" />
                </div>

                <div
                    className="
              relative z-10
              md:rounded-3xl md:overflow-hidden md:shadow-2xl
              md:max-w-2xl md:w-full md:mx-8
              flex flex-col
              md:m-8
            "
                >
                    {/* Item name */}
                    <div className="bg-zestia-red-500 p-4 text-white font-extrabold text-[6vh] leading-tight">
                        {item.name}
                    </div>

                    {/* Item image */}
                    <div className="relative h-[60vh] overflow-hidden">
                        <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            className="object-cover object-top pointer-events-none"
                        />
                    </div>



                    {/* Ingredients */}
                    <div className="bg-white text-zestia-red-500 font-bold text-[4vh] leading-tight p-5">
                        {item.ingredients}
                    </div>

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