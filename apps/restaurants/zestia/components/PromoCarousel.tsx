"use client"
import { useState, useRef } from "react"
import PromoCard from "./PromoCard"

type PromoItem = {
    title: string
    description: string
    image: string
}

const items: PromoItem[] = [
    {
        title: "Combo UP!",
        description: "Grilled dark chicken, glazed in Greek hot honey. Sweet heat, simple and bold. Add it to any entrée!",
        image: "/images/hotHoneyPromo.png"
    },
    {
        title: "Signature Bowls",
        description: "Fresh and packed with flavor.",
        image: "/images/newBowls.jpg"
    }
]

const GAP = 32 // px between cards

export default function PromoCarousel() {
    const [current, setCurrent] = useState(0)
    const [dragOffset, setDragOffset] = useState(0)
    const startX = useRef<number | null>(null)
    const isDragging = useRef(false)
    const containerRef = useRef<HTMLDivElement>(null)

    const prev = () => setCurrent((i) => (i === 0 ? items.length - 1 : i - 1))
    const next = () => setCurrent((i) => (i === items.length - 1 ? 0 : i + 1))

    const handleDragStart = (clientX: number) => {
        startX.current = clientX
        isDragging.current = true
    }

    const handleDragMove = (clientX: number) => {
        if (!isDragging.current || startX.current === null) return
        setDragOffset(clientX - startX.current)
    }

    const handleDragEnd = () => {
        if (!isDragging.current) return
        if (Math.abs(dragOffset) > 50) {
            dragOffset < 0 ? next() : prev()
        }
        setDragOffset(0)
        startX.current = null
        isDragging.current = false
    }

    const containerWidth = containerRef.current?.offsetWidth ?? 0
    const cardWidth = containerWidth // each card = full container width
    const translateX = -(current * (cardWidth + GAP)) + dragOffset

    return (
        <div
            ref={containerRef}
            className="relative h-full w-full overflow-hidden cursor-grab active:cursor-grabbing select-none"
            // touch input callbacks
            onTouchStart={(e) => handleDragStart(e.touches[0]!.clientX)}
            onTouchMove={(e) => handleDragMove(e.touches[0]!.clientX)}
            onTouchEnd={handleDragEnd}
            // mouse
            onMouseDown={(e) => handleDragStart(e.clientX)}
            onMouseMove={(e) => handleDragMove(e.clientX)}
            onMouseUp={handleDragEnd}
            onMouseLeave={handleDragEnd}
        >
            <div
                className="flex h-full"
                style={{
                    gap: `${GAP}px`,
                    transform: `translateX(${translateX}px)`,
                    transition: dragOffset === 0 ? "transform 0.3s ease" : "none",
                }}
            >
                {items.map((item, i) => (
                    <div key={i} className="h-full shrink-0" style={{ width: `${containerWidth}px` }}>
                        <PromoCard {...item} />
                    </div>
                ))}
            </div>
        </div>
    )
}