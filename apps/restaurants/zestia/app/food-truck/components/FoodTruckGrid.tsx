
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
        <div className="flex flex-row justify-center gap-4 px-6 md:px-12 mx-auto max-w-7xl">
            {items.map((item) => (
                <ItemCard
                    key={item.name}
                    name={item.name}
                    img={item.image}
                    ingredients={`${item.availableItems}\n$${item.dollarsPerPerson}/per person`}
                    onClick={() => router.push(`food-truck/${menuItemNameToSlug(item.name)}`)}
                />
            ))}
        </div>
    )
}
