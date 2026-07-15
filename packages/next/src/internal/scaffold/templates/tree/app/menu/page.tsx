"use client";
import { useMenu } from "@zorgo/next";


export default function MenuPage() {
    const { items, categories } = useMenu();
    return (
        <div>
            <h1>Menu</h1>
            <pre>{JSON.stringify(items, null, 2)}</pre>
            <pre>{JSON.stringify(categories, null, 2)}</pre>
        </div>
    )
}