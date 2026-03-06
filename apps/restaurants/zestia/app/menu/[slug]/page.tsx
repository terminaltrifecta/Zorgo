// /menu/[slug]/page.tsx
import { items } from "@/lib/menu"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { nameToSlug } from "@/app/utils/nameToSlug"
import Image from "next/image"
import Button from "@/components/Button"
import { getDominantColor } from "@/app/utils/getDomColor"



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

    const bgColor = await getDominantColor(item.image)

    return (
        <main>

            <div className="relative w-full bg-white">

                <div className="grid grid-cols-1 h-[80vh] md:grid-cols-2 md:h-[50vh] bg-zestia-red-500 overflow-visible">
                    <div className="relative w-full h-[45vh] md:h-full overflow-visible">
                        <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            draggable="false"
                            className="object-contain object-center md:object-top [filter:drop-shadow(0_0_20px_rgba(255,255,255,0.5))]"
                        />
                    </div>

                    <div className="grid grid-rows-3 p-4 space-y-4 ">
                        <div className="row-start-1 row-span-2 flex items-center ">
                            <div className="space-y-4">
                                <div className="text-white font-extrabold text-[5vh] leading-normal">
                                    {item.name}
                                </div>
                                <div className="text-white text-[2vh] md:w-[60%] text-justify">
                                    {item.ingredients}
                                </div>
                            </div>
                        </div>
                        <div className="row-start-3 w-full flex md:items-start">
                            <div className="w-full md:w-[60%]">
                                <Button text={"Add to Cart"} url={"https://zestia.craverapp.com/"} variant="ghost" />
                            </div>
                        </div>
                    </div>

                </div>


                <div className="bg-white p-6">
                </div>
            </div>
        </main >
    )
}