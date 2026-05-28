"use client"

import ItemCard from "@/app/menu/components/ItemCard"
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs"
import { useRouter } from "next/navigation"
import type { MenuItem } from "@zorgo-website-core"

function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`
}

export type CateringGridItem = Pick<MenuItem, "name" | "image_path" | "per_person"> & {
    displayImage: string;
    displayPrice: number;
}

export default function CateringGrid({ items }: { items: CateringGridItem[] }) {
    const router = useRouter()
    return (
        <div className="grid grid-cols-2 gap-4 px-6 md:grid-cols-3 md:gap-4 md:px-12 lg:grid-cols-4">
            {items.map((item) => (
                <ItemCard
                    key={item.name}
                    name={item.name}
                    img={item.displayImage}
                    ingredients={item.per_person
                        ? `from ${formatPrice(item.displayPrice)} per person`
                        : `starting at ${formatPrice(item.displayPrice)}`
                    }
                    onClick={() => router.push(`catering/${menuItemNameToSlug(item.name)}`)}
                />
            ))}
        </div>
    )
}
