// /menu/page.tsx

import Title from "../../components/layout/Title"
import CategoryCarousel from "./components/Carousel"
import { items } from "@/lib/menu"


export default function MenuPage() {


    return (
        <>
            <div className="w-full">
                <Title title="Our Menu" image="/images/menu.png" />
            </div>

            {/* Render one carousel per category */}
            <div className="w-full">
                {Object.entries(items).map(([category, itemList]) => (
                    <CategoryCarousel
                        key={category}
                        category={category}
                        itemList={itemList}
                    />
                ))}
            </div>
        </>
    )
}