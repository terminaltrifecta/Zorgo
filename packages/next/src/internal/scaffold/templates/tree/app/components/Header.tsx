"use client"
import Link from "next/link"
import { useLocation, useCart } from "@zorgo/next"
import { ShoppingCart } from "lucide-react"

const pages = [
    {
        name: "Home",
        href: "/",
    },
    {
        name: "Menu",
        href: "/menu",
    },
    {
        name: "Locations",
        href: "/locations",
    }

]

export default function Header() {
    const { availableLocations, currentLocation, setLocation } = useLocation();

    return (
        <div className="w-full h-20 bg-gray-500 flex flex-row justify-between items-center sticky top-0 z-50">

            <Logo />

            <NavLinks />
            <div className="flex flex-row items-center justify-center gap-4 h-full">
                <CartButton />
                <LocationDropdown />


            </div>




        </div>
    )
}

function NavLinks() {
    return (
        <div className=" h-full flex items-center justify-center">
            <div className="flex-1">
                {pages.map(page => (
                    <Link
                        href={page.href}
                        key={page.name}
                        className="p-4 text-white "
                    >
                        {page.name}
                    </Link>
                ))}

            </div>
        </div>

    )
}

function LocationDropdown() {
    const { availableLocations, currentLocation, setLocation } = useLocation();

    return (

        <select
            className="bg-white"
            value={currentLocation?.location_id ?? ""}
            onChange={(e) => {
                const next = availableLocations.find(location => location.location_id === parseInt(e.target.value));
                if (next) setLocation(next);
            }}
        >
            <option value="" disabled>
                Select a location
            </option>
            {availableLocations.map(location => (
                <option
                    key={location.location_id}
                    value={location.location_id.toString()}>
                    {location.name}
                </option>
            ))}
        </select>


    )
}

function Logo() {
    return (
        <button className="aspect-square h-full bg-red-500">

        </button>
    )
}

function CartButton() {
    const { items } = useCart();
    const itemCount = items.length;
    return (
        <Link href="/checkout" className="aspect-square h-full  flex items-center justify-center  hover:bg-blue-600/30 cursor-pointer">
            <ShoppingCart className="w-6 h-6" />
            <span className="text-sm  text-white rounded-full w-6 h-6 flex items-center justify-center">
                {itemCount}
            </span>
        </Link>
    )
}