// /catering/[slug]/page.tsx
import { items } from "@/lib/catering"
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
        title: `${item.name} | Zestia Greek Street Food`,
        description: item.ingredients.slice(0, 155),
        openGraph: {
            title: item.name,
            description: item.ingredients.slice(0, 155),
            images: item.image ? [{ url: item.image }] : [],
        },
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


            <div className="relative w-full md:min-h-screen md:flex md:items-center md:justify-center flex">

                <div
                    className="relative z-10 md:overflow-hidden md:w-full flex flex-col"
                >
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
                    <div className="m-8 flex flex-col">
                        <div className="bg-white text-zestia-gray-500 font-normal text-[4vh] leading-[1] p-5 whitespace-pre-line">
                            {"Includes... \n"} {item.ingredients}
                        </div>
                        <div className="bg-white p-6 flex justify-center md:w-[30vw]">
                            <Button text={"Place your order"} url={"https://www.ezcater.com/brand/zestia-greek-street-food"} />
                        </div>
                    </div>
                </div>
            </div>


        </main>
    )
}