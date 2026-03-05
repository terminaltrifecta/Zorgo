"use client"
import { useRef } from "react"
import { useRouter } from "next/navigation"
import ItemCard from "./ItemCard"
import { nameToSlug } from "@/app/utils/nameToSlug"


export default function CategoryCarousel({ category, itemList, basePath = "/menu" }) {
    const router = useRouter()
    const validItems = Array.isArray(itemList)
        ? itemList.filter(item => item.name)
        : []

    const scrollRef = useRef<HTMLDivElement>(null)
    const isDragging = useRef(false)
    const startX = useRef(0)
    const scrollStart = useRef(0)
    const didDrag = useRef(false)

    const onMouseDown = (e: React.MouseEvent) => {
        if (!scrollRef.current) return
        isDragging.current = true
        didDrag.current = false
        startX.current = e.pageX
        scrollStart.current = scrollRef.current.scrollLeft
        scrollRef.current.style.cursor = "grabbing"
    }

    const onMouseMove = (e: React.MouseEvent) => {
        if (!isDragging.current || !scrollRef.current) return
        const walk = (e.pageX - startX.current) * 1.2
        if (Math.abs(walk) > 5) didDrag.current = true
        scrollRef.current.scrollLeft = scrollStart.current - walk
    }

    const onMouseUp = () => {
        isDragging.current = false
        if (scrollRef.current) scrollRef.current.style.cursor = "grab"
    }

    const onMouseLeave = () => {
        isDragging.current = false
        if (scrollRef.current) scrollRef.current.style.cursor = "grab"
    }

    const onClickCapture = (e: React.MouseEvent) => {
        if (didDrag.current) e.stopPropagation()
    }

    return (
        <div>
            <div className="text-zestia-red-500 font-extrabold text-[4vh] leading-tight p-12">
                {category}
            </div>
            <div
                ref={scrollRef}
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseLeave}
                onClickCapture={onClickCapture}
                className="flex flex-row gap-8 overflow-x-auto pb-16 scrollbar-hide select-none cursor-grab"
            >
                <div className="pl-4 flex-shrink-0" />
                {validItems.length > 0 ? (
                    validItems.map((item, index) => (
                        <div
                            key={index}
                            className="flex-shrink-0"
                            onMouseDownCapture={onMouseDown}
                        >
                            <ItemCard
                                name={item.name}
                                img={item.image}
                                ingredients={item.ingredients}
                                onClick={() => {
                                    if (!didDrag.current) {
                                        console.log("navigating to:", `${basePath}/${nameToSlug(item.name)}`)
                                        router.push(`${basePath}/${nameToSlug(item.name)}`)
                                    } else {
                                        console.log("blocked by drag")
                                    }
                                }}
                            />
                        </div>
                    ))
                ) : (
                    <p className="text-gray-400 italic px-4">Coming soon...</p>
                )}
                <div className="pr-4 flex-shrink-0" />
            </div>
        </div>
    )
}