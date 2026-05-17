"use client"

import ItemCard from "@/app/menu/components/ItemCard"
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs"
import { useRouter } from "next/navigation"
import { cateringInfo, CateringInfo } from "@/lib/catering"

function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`
}


export default function CateringGrid({ items }: { items: CateringInfo[] }) {
    const router = useRouter()
    return (
        <div className="grid grid-cols-2 gap-4 px-6 md:grid-cols-3 md:gap-4 md:px-12 lg:grid-cols-4">
            {items.map((item) => (
                <ItemCard
                    key={item.name}
                    name={item.name}
                    img={item.imageUrl}
                    ingredients={item.isPackage
                        ? `from ${formatPrice(item.pricePerPersonNative)} per person`
                        : `starting at ${formatPrice(item.pricePerPersonNative)}`
                    }
                    onClick={() => router.push(`catering/${menuItemNameToSlug(item.name)}`)}
                />
            ))}
        </div>
    )
}
