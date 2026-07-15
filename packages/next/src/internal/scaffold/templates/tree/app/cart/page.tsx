"use client";
import { useCart } from "@zorgo/next";

export default function CartPage() {
    const { items, total, removeItem } = useCart();
    return (
        <div className="flex flex-col content-center justify-center items-center">
            <h1 className="text-2xl font-bold text-">Cart</h1>
            <div className="bg-blue-500">
                {items.map((item, index) => (
                    <div key={item.base_item_id}>
                        <h2>{item.name}</h2>
                        <p>{item.price}</p>
                        <button onClick={() => {
                            removeItem(index)
                            console.log("removed item at index", index)
                        }}>Remove</button>
                    </div>
                ))}
            </div>

            <p>Total: {total}</p>
        </div>
    )
}
