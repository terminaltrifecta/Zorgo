"use client";
import { useMenu } from "@zorgo/next";


export default function MenuPage() {
    const { items, categories } = useMenu();

    return (
        <>
            {categories.map((category) => (
                <div key={category.category_id} className="flex flex-col gap-4">
                    <h1 className="text-2xl text-center font-bold">{category.name}</h1>

                    <div className="flex flex-row flex-wrap gap-4 content-center justify-center py-4">

                        {items.filter(item => item.category_id === category.category_id).map(item => {
                            return (
                                <ItemCard key={item.base_item_id} itemName={item.name} />
                            )
                        })}
                    </div>



                </div>
            ))}
        </>
    );
}

function ItemCard({ itemName }: { itemName: string }) {
    return (
        < div className="bg-red-500 w-60 h-100 flex flex-col" >
            <div className="flex-3 bg-blue-500">

            </div>

            <div className="flex flex-1 flex-col bg-green-500 text-center items-center justify-center">
                <h1>{itemName}</h1>
                <button className="bg-blue-500 text-white p-2 rounded-md hover:bg-blue-600 cursor-pointer">
                    Add to cart
                </button>
            </div>
        </div >
    )
}