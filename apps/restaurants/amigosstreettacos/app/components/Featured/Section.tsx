import { formatDate, startOfWeek } from "date-fns";
import FeaturedCard from "./Card";

// variant ids.. should eventually be from ztech
const featuredItemIDs = [1, 2, 3];

export default function FeaturedSection() {
    return (
        <div className="px-4 py-6 flex flex-col gap-4">
            <div>
                <h1 className="text-4xl font-bold text-black">Dishes of the Week</h1>
                <p className="text-xl text-gray-500">
                    Updated {formatDate(startOfWeek(new Date()), "MM/dd/yyyy")}
                </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
                {featuredItemIDs.map(id => (
                    <FeaturedCard key={id} item_id={id} />
                ))}
            </div>
        </div>
    )
}