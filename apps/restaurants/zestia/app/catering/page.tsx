"use client"
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import ItemCard from "@/app/menu/components/ItemCard"
import { nameToSlug } from "../utils/nameToSlug"
import { useRouter } from "next/navigation"
import { cateringInfo, CateringInfo } from "@/lib/catering"
import { Metadata } from "next"

export async function generateMetadata({ params }): Promise<Metadata> {
    return {
        alternates: {
            canonical: `/catering/${params.slug}`,
        },
    };
}

function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`
}

function SectionHeader({ title }: { title: string }) {
    return (
        <div className="flex items-center gap-4 px-6 md:px-12 pt-12 pb-6">
            <h2 className="text-zestia-red-500 font-extrabold text-3xl md:text-4xl leading-tight shrink-0">
                {title}
            </h2>
            <div className="h-[2px] bg-zestia-red-200 flex-1" />
        </div>
    )
}


function CateringGrid({ items }: { items: CateringInfo[] }) {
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
                    onClick={() => router.push(`catering/${nameToSlug(item.name)}`)}
                />
            ))}
        </div>
    )
}

export default function Catering() {
    const packages = cateringInfo.filter(item => item.isPackage)
    const alaCarte = cateringInfo.filter(item => !item.isPackage)

    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            <SectionHeader title="Catering Packages" />
            <CateringGrid items={packages} />

            <SectionHeader title="À la carte" />
            <CateringGrid items={alaCarte} />

            <div className="pb-16" />

            <Mission
                eyebrow=""
                heading="Order healthy catering in Metro Detroit"
                body={`Our catering packages are the crowd pleaser for any occasion. Let us take care of the feast so you can focus on what matters most.`}
                imageSrc="/images/platter.png"
                imageAlt="Order healthy catering in Metro Detroit"
                backgroundColor="bg-zestia-red-500"
                buttons={[
                    { text: "Order for Pick up", url: "https://www.ezcater.com/brand/zestia-greek-street-food", variant: "ghost" },
                ]}
            />
        </div>
    )
}