"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import Form from "@/components/Form"
import CateringGrid, { type CateringGridItem } from "./components/CateringGrid"
import { useGetCateringMenu, type MenuItem, type Category } from "@zorgo-website-core"



const CATERING_FALLBACK_IMAGE = "/images/catering.png";

function resolveImagePath(imagePath: string | null | undefined): string {
    if (!imagePath) return CATERING_FALLBACK_IMAGE;
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
        return imagePath;
    }
    if (imagePath.startsWith("/")) {
        return imagePath;
    }
    return `https://dhnpoxorllfdobwftkyb.supabase.co/storage/v1/object/public/${imagePath}`;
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

function categoryTitle(categoryName: string) {
    if (categoryName === "Catering A La Carte") return "À la carte";
    return categoryName;
}

export default function Catering() {
    const { categories, items } = useGetCateringMenu();

    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            {categories.map((category: Category) => {
                const itemList: CateringGridItem[] = items
                    .filter((item: MenuItem) => item.category_id === category.category_id)
                    .map((item: MenuItem) => ({
                        name: item.name,
                        image_path: item.image_path,
                        per_person: item.per_person,
                        displayImage: resolveImagePath(item.image_path),
                        displayPrice: item.variants?.[0]?.price ?? 0,
                    }));

                return (
                    <div key={category.category_id}>
                        <SectionHeader title={categoryTitle(category.name)} />
                        <CateringGrid items={itemList} />
                    </div>
                );
            })}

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


            < Form category="Catering Inquiry" title={"Got a special request?"} subtitle="Tell us more! We'll get back to you as soon as possible." allowAttachments={true} />

        </div>
    )
}
