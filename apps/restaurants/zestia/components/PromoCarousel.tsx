"use client"
import { useState, useRef, useEffect, useCallback } from "react"
import PromoCard from "./PromoCard"

type PromoItem = {
    title: string
    description: string
    image: string
}

const items: PromoItem[] = [
    {
        title: "Greek Hot Honey Chicken",
        description: "Grilled dark chicken, glazed in Greek hot honey. Sweet heat, simple and bold. Add it to any entrée!",
        image: "/images/hotHoneyPromo.png"
    },
    {
        title: "Signature Bowls",
        description: "Fresh and packed with flavor.",
        image: "/images/newBowls.jpg"
    },
    {
        title: "Combo UP!",
        description: "Level up your meal with our new combos - fries, pita chips, nachos and a drink, all in one crave-worthy upgrade.",
        image: "/images/comboUp.png"
    },
    {
        title: "Chicken Lemon Rice Soup",
        description: "Our home-made chicken lemon rice soup is back just in time for soup season!",
        image: "/images/Soup.jpg"
    },
    {
        title: "Late Night Munchies",
        description: "Late night cravings? We're now open late at all locations. Come get your fix!",
        image: "/images/openLate.png"
    },
]

const GAP = 32 // px between cards

// 👇 How many cards to show based on container width
function getVisibleCount(width: number): number {
    if (width >= 1280) return 3
    if (width >= 768) return 2
    return 1
}

export default function PromoCarousel() {
    const [current, setCurrent] = useState(0)
    const [dragOffset, setDragOffset] = useState(0)
    const [containerWidth, setContainerWidth] = useState(0)
    const startX = useRef<number | null>(null)
    const isDragging = useRef(false)
    const containerRef = useRef<HTMLDivElement>(null)
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

    // 👇 Track container width with a ResizeObserver
    useEffect(() => {
        const el = containerRef.current
        if (!el) return
        const observer = new ResizeObserver(([entry]) => {
            setContainerWidth(entry!.contentRect.width)
        })
        observer.observe(el)
        return () => observer.disconnect()
    }, [])

    const visibleCount = getVisibleCount(containerWidth)
    const maxIndex = items.length - visibleCount
    const cardWidth = containerWidth > 0
        ? (containerWidth - GAP * (visibleCount - 1)) / visibleCount
        : 0

    const next = useCallback(() =>
        setCurrent((i) => Math.min(i + 1, maxIndex)), [maxIndex])
    const prev = useCallback(() =>
        setCurrent((i) => Math.max(i - 1, 0)), [])

    // Clamp current index when visibleCount changes (e.g. on resize)
    useEffect(() => {
        setCurrent((i) => Math.min(i, maxIndex))
    }, [maxIndex])

    const resetInterval = useCallback(() => {
        if (intervalRef.current) clearInterval(intervalRef.current)
        intervalRef.current = setInterval(() => {
            setCurrent((i) => (i >= maxIndex ? 0 : i + 1))
        }, 5000)
    }, [maxIndex])

    useEffect(() => {
        resetInterval()
        return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
    }, [resetInterval])

    const handleDragStart = (clientX: number) => {
        startX.current = clientX
        isDragging.current = true
        if (intervalRef.current) clearInterval(intervalRef.current)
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
        resetInterval()
    }

    const translateX = -(current * (cardWidth + GAP)) + dragOffset

    return (
        <div
            ref={containerRef}
            className="relative h-full w-full overflow-hidden cursor-grab active:cursor-grabbing select-none"
            onTouchStart={(e) => handleDragStart(e.touches[0]!.clientX)}
            onTouchMove={(e) => handleDragMove(e.touches[0]!.clientX)}
            onTouchEnd={handleDragEnd}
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
                    <div key={i} className="h-full shrink-0" style={{ width: `${cardWidth}px` }}>
                        <PromoCard {...item} />
                    </div>
                ))}
            </div>
        </div>
    )
}