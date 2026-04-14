import { formatDate, startOfWeek } from "date-fns";
import FeaturedCard from "./Card";

// variant ids.. should eventually be from ztech


const featured = [
    {
        item_id: 231,
        imagePath: "/images/Birria_Tacos.png"
    }, {
        item_id: 31,
        imagePath: "/images/Asada_Fries.png"
    }, {
        item_id: 42,
        imagePath: "/images/Shrimp_Tacos_Combo.png"
    }
]
export default function FeaturedSection() {
    return (
        <div className="py-6 flex flex-col gap-8 px-2 md:px-0 w-full">
            <div>
                <h1 className="text-4xl font-bold text-black">Dishes of the Week</h1>
                <p className="text-xl text-gray-500">
                    Updated {formatDate(startOfWeek(new Date()), "MM/dd/yyyy")}
                </p>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-2">
                {featured.map((item: { item_id: number, imagePath: string }) => (
                    <FeaturedCard key={item.item_id} item_id={item.item_id} imagePath={item.imagePath} />
                ))}
            </div>
        </div>
    )
}