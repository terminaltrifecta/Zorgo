'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { LocationSelector, useCart } from '@zorgo-website-core'
import Button from '../Button'
import LocationSelectionPopup from '../LocationSelectionPopup'
import { Location } from '@zorgo/universal/interfaces'
import { useLocation } from '@zorgo-website-core'
import { MapPin, Cart } from "iconoir-react";
import { useRouter } from 'next/navigation';
/*
    { label: 'Food Truck', href: '/food-truck/' },
    { label: 'Delivery', href: '/delivery/' },
    { label: 'Careers', href: '/careers/' },

*/

const baseNavLinks = [
    { label: 'Menu', href: '/menu/' },
    { label: 'Catering', href: '/catering/' },
    { label: 'Food Truck', href: '/food-truck/' },
    { label: 'Locations', href: '/locations/' },
    { label: 'About', href: '/about/' },
    { label: 'Gift Cards', href: 'https://squareup.com/gift/VGM9XGMHSFH98/order', external: true },
    { label: 'Careers', href: '/careers/' },

]
const navItemClass = 'inline-block text-[2vh] font-bold tracking-wide lg:text-center whitespace-nowrap p-5 lg:hover:text-zestia-red-600'
const mobileNavItemClass = `block w-full px-[5%] py-5 ${navItemClass}`

export default function Header() {
    const [menuOpen, setMenuOpen] = useState(false)
    const [locationOpen, setLocationOpen] = useState(false)
    const [isCartCountAnimating, setIsCartCountAnimating] = useState(false)
    const { itemCount } = useCart()
    const { locations, setSelectedLocation } = useLocation(false)
    const previousItemCountRef = useRef(itemCount)
    const router = useRouter();

    useEffect(() => {
        if (previousItemCountRef.current !== itemCount && itemCount > 0) {
            setIsCartCountAnimating(true)
            const timeoutId = window.setTimeout(() => {
                setIsCartCountAnimating(false)
            }, 180)
            previousItemCountRef.current = itemCount
            return () => window.clearTimeout(timeoutId)
        }

        previousItemCountRef.current = itemCount
    }, [itemCount])



    const navLinks = [
        ...baseNavLinks,
        { label: itemCount > 0 ? `Cart (${itemCount})` : 'Cart', href: '/cart/' },
    ]

    return (
        <header className="sticky top-0 z-50 bg-white shadow-sm h-[12vh]">
            <div className="w-full max-w-[1400px] mx-auto px-8 flex items-center justify-between h-full">

                {/* Logo */}
                <Link href="/" className="w-[160px] flex items-center justify-start flex-shrink-0">
                    <Image
                        src="/images/logo.png"
                        alt="Zestia Flame Logo"
                        width={300}
                        height={276}
                        className="h-[8vh] w-auto"
                        priority
                    />
                </Link>

                {/* Desktop nav */}

                <nav aria-label="Main navigation" className="hidden h-full lg:flex flex-1 items-center justify-center text-zestia-red-500 ">
                    <ul className="flex items-center">
                        {navLinks.map((link) => (
                            <li key={link.href}>
                                {link.external ? (
                                    <a
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={navItemClass}
                                    >
                                        {link.label}
                                    </a>
                                ) : (
                                    <Link href={link.href} className={navItemClass}>
                                        {link.label}
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>


                </nav>

                <div className="hidden md:flex items-center justify-end gap-3 flex-shrink-0 md:w-[25vw] lg:w-[16vw] min-w-[140px] [&>*]:whitespace-nowrap">
                    <LocationSelector className="shrink-0" />
                    <Button
                        text="Order online"
                        url="https://zestia.craverapp.com/"
                        size="sm"
                    />
                </div>

                {/* Mobile nav buttons */}
                <div className="flex items-center gap-2 md:hidden ">


                    {/*

                    <button onClick={() => setLocationOpen(true)}>
                        <MapPin className="text-zestia-red-500" width={32} height={32} strokeWidth={2} />
                    </button>

                    */}

                    <button
                        onClick={() => router.push('/cart')}
                        className="relative"
                        aria-label={itemCount > 0 ? `Cart with ${itemCount} items` : 'Cart'}
                    >
                        <Cart className="text-zestia-red-500" width={32} height={32} strokeWidth={2} />
                        {itemCount > 0 && (
                            <span className={`
                            absolute -top-1 -right-1 min-w-[18px] h-[18px]
                            px-1 rounded-full bg-white border-4
                            border-zestia-red-500
                            transform-gpu transition-transform duration-200 ease-out 
                               ${isCartCountAnimating ? 'scale-125' : 'scale-100'}
                               `}>
                            </span>
                        )}
                    </button>

                    {locationOpen && (
                        <LocationSelectionPopup
                            locations={locations}
                            onSelect={(location: Location) => {
                                setSelectedLocation(location);
                                setLocationOpen(false);
                            }} />
                    )}

                    <button
                        className="text-zestia-red-500 p-2"
                        aria-label="Menu Toggle"
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((prev) => !prev)}
                    >
                        {menuOpen ? (
                            <svg viewBox="0 0 1000 1000" className="w-7 fill-current" aria-hidden="true">
                                <path d="M742 167L500 408 258 167C246 154 233 150 217 150 196 150 179 158 167 167 154 179 150 196 150 212 150 229 154 242 171 254L408 500 167 742C138 771 138 800 167 829 196 858 225 858 254 829L496 587 738 829C750 842 767 846 783 846 800 846 817 842 829 829 842 817 846 804 846 783 846 767 842 750 829 737L588 500 833 258C863 229 863 200 833 171 804 137 775 137 742 167Z" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 448 512" className="w-7 fill-current" aria-hidden="true">
                                <path d="M16 132h416c8.837 0 16-7.163 16-16V76c0-8.837-7.163-16-16-16H16C7.163 60 0 67.163 0 76v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16z" />
                            </svg>
                        )}
                    </button>
                </div>
            </div >

            {/* Mobile dropdown — absolute so it floats over page content */}
            {
                menuOpen && (
                    <nav aria-label="Mobile navigation" className="md:hidden absolute top-full left-0 right-0 z-50 border-t border-gray-100 shadow-md">
                        <ul>
                            {navLinks.map((link) => (
                                <li
                                    key={link.href}
                                    className="bg-white flex items-center h-[7.5vh] border-t text-left text-lg text-zestia-red-500 hover:bg-zestia-red-500 hover:text-white transition-colors"
                                >
                                    {link.external ? (
                                        <a
                                            href={link.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={mobileNavItemClass}
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            {link.label}
                                        </a>
                                    ) : (
                                        <Link
                                            href={link.href}
                                            className={mobileNavItemClass}
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            {link.label}
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </nav>
                )
            }
        </header >
    )
}
