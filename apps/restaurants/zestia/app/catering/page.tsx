import Title from "@/components/layout/Title"
import CategoryCarousel from "../menu/components/Carousel"
import { items } from "@/lib/catering"
import Mission from "@/components/Mission"

export default function Catering() {
    return (
        <div className="space-y-6">
            <Title title="Catering" image="/images/catering.png" />


            <Mission
                eyebrow=""
                heading="Fast and easy catering for any size event"
                body={`Zestia Greek Street Food offers healthy catering in Metro Detroit. We also cater to any dietary need, offering keto, vegan, vegetarian, and gluten-free options.`}
                imageSrc="/images/rcgbf.png"
                imageAlt="Our Mission"
                backgroundColor="bg-zestia-red-500"
                buttons={[
                    { text: "Order for Pick up", url: "https://www.ezcater.com/brand/zestia-greek-street-food", variant: "ghost" },
                ]}
            />

            <div className="w-full">
                {Object.entries(items).map(([category, itemList]) => (
                    <CategoryCarousel
                        key={category}
                        category={category}
                        itemList={itemList}
                        basePath={"/catering"}
                    />
                ))}
            </div>


            <Mission // bg color is supposed to be #43581E... not dealing w that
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