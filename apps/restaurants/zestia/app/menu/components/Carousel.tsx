"use client"
import { useRef } from "react"
import { useRouter } from "next/navigation"
import ItemCard from "./ItemCard"
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs"
import { MenuItem } from "@zorgo-website-core/src"

export type CarouselItem = Pick<MenuItem, "name"> & {
    ingredients: string;
    image: string;
}

export default function CategoryCarousel({
    category,
    itemList,
    basePath = "/menu",
}: {
    category: string;
    itemList: CarouselItem[];
    basePath?: string;
}) {
    const router = useRouter()
    const validItems = Array.isArray(itemList)
        ? itemList.filter(item => item.name)
        : []



    return (
        <div>
            <div className="text-zestia-red-500 font-extrabold text-[4vh] leading-tight p-12">
                {category}
            </div>
            <div
                className="
             grid grid-cols-2 gap-4 px-4
             md:grid-cols-3 md:gap-4 md:overflow-x-visible md:cursor-default md:px-8 md:pb-8
             lg:grid-cols-5
           "
            >
                {validItems.length > 0 ? (
                    validItems.map((item, index) => (
                        <div
                            key={index}
                        >
                            <ItemCard
                                name={item.name}
                                img={item.image}
                                ingredients={item.ingredients}
                                onClick={() => {
                                    router.push(`${basePath}/${menuItemNameToSlug(item.name)}`)
                                }}
                            />
                        </div>
                    ))
                ) : (
                    <p className="text-gray-400 italic px-4">Coming soon...</p>
                )}
            </div>
        </div>
    )
}
