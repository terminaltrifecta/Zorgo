
"use client"

import ItemCard from "@/app/menu/components/ItemCard"
import { menuItemNameToSlug } from "@zorgo"
import { useRouter } from "next/navigation"
import { FoodTruckPackageInfo } from "@/lib/foodTruck"

function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`
}

export default function FoodTruckGrid({ items }: { items: FoodTruckPackageInfo[] }) {
    const router = useRouter()
    return (
        <div className="flex flex-row justify-center gap-4">
            {items.map((item) => (
                <ItemCard
                    key={item.name}
                    name={item.name}
                    img={item.image}
                    ingredients={`${item.description}\n$${item.basePricePerPerson}/per person`}
                    onClick={() => router.push(`food-truck/${menuItemNameToSlug(item.name)}`)}
                    className="h-[52vw] md:h-72 lg:h-72"
                />
            ))}
        </div>
    )
}
