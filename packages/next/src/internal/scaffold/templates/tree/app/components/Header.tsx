"use client";
import Link from "next/link";
import Image from "next/image";
import { useLocation, useCart } from "@zorgo/next";
import { ShoppingCart, MapPin } from "lucide-react";

const pages = [
    {
        name: "Home",
        href: "/",
    },
    {
        name: "Locations",
        href: "/locations",
    },
];

export default function Header() {
    const { currentLocation } = useLocation();

    return (
        <div className="p-4 pr-12 pl-6  w-full bg-background-elevated flex flex-row justify-between items-center sticky top-0 z-50 text-foreground">
            <Logo />

            <div className="flex flex-row items-center justify-center gap-6 md:gap-12 h-full">
                <Link
                    href="/locations"
                    className="flex items-center gap-2 hover:opacity-50 transition-opacity duration-300"
                >
                    <MapPin className="w-8 h-8" strokeWidth={2} />
                    <p className="text-xl font-semibold hidden md:block">
                        {currentLocation?.name ?? "Find a Location"}
                    </p>
                </Link>
                <Link href="/menu">
                    <div className="bg-primary text-primary-foreground text-xl font-bold p-3 md:px-8 rounded-lg hover:opacity-50 transition-opacity duration-300">
                        Order
                    </div>
                </Link>
                <CartButton />
            </div>
        </div>
    );
}

function NavLinks() {
    return (
        <div className=" h-full flex items-center justify-center">
            <div className="flex-1">
                {pages.map((page) => (
                    <Link href={page.href} key={page.name} className="p-4">
                        {page.name}
                    </Link>
                ))}
            </div>
        </div>
    );
}

function LocationDropdown() {
    const { availableLocations, currentLocation, setLocation } = useLocation();

    return (
        <select
            className="text-xl font-semibold"
            value={currentLocation?.location_id ?? ""}
            onChange={(e) => {
                const next = availableLocations.find(
                    (location) =>
                        location.location_id === parseInt(e.target.value),
                );
                if (next) setLocation(next);
            }}
        >
            <option value="" disabled>
                Select a location
            </option>
            {availableLocations.map((location) => (
                <option
                    key={location.location_id}
                    value={location.location_id.toString()}
                >
                    {location.name}
                </option>
            ))}
        </select>
    );
}

function Logo() {
    return (
        <Link
            href="/"
            className="hover:opacity-50 transition-opacity duration-300"
        >
            {/* bg-primary shows through until logo.png (written by scripts/prebuild.ts) paints */}
            <div className="bg-primary w-16 h-16 rounded-lg overflow-hidden">
                {/* unoptimized: prebuild writes one logo.png, and the custom
                    loader has no variants to snap to for it */}
                <Image
                    src="/images/logo.png"
                    alt="Home"
                    width={64}
                    height={64}
                    unoptimized
                    className="w-full h-full object-cover"
                />
            </div>
        </Link>
    );
}

function CartButton() {
    const { items } = useCart();
    const itemCount = items.length;
    return (
        <Link
            href="/checkout"
            className="relative cursor-pointer hover:opacity-50 transition-opacity duration-300"
        >
            <ShoppingCart className="w-8 h-8" strokeWidth={2} />
            <span
                className={`absolute -top-1.5 -right-2 min-w-5 h-5 px-1 rounded-full flex items-center justify-center text-xs font-semibold text-primary-foreground ${
                    itemCount > 0 ? "bg-primary" : "bg-background"
                }`}
            >
                {itemCount}
            </span>
        </Link>
    );
}
