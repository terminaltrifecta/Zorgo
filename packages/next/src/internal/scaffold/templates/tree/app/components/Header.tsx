"use client"
import Link from "next/link"
import { useLocation } from "@zorgo/next"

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
        <div className="w-full h-20 bg-gray-500 flex flex-row justify-between items-center">

            <Logo />

            <NavLinks />
            <LocationDropdown />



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
            value={currentLocation?.location_id}
            onChange={(e) => setLocation(availableLocations.find(location => location.location_id === parseInt(e.target.value)) || availableLocations[0])}
        >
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

function NavButton() {
    return (
        <button className="aspect-square h-full bg-green-500">

        </button>
    )
}