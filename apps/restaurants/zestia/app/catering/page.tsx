import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import ItemCard from "@/app/menu/components/ItemCard"
import { cateringInfo, CateringInfo } from "@/lib/catering"
import Form from "@/components/Form"

import CateringGrid from "./components/CateringGrid"

export const metadata = {
    alternates: { canonical: '/catering' },
};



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


            < Form category="Catering Inquiry" title={"Got a special request?"} subtitle="Tell us more! We'll get back to you as soon as possible." allowAttachments={true} />

        </div>
    )
}