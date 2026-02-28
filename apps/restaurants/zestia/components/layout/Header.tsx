'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

const navLinks = [
    { label: 'Menu', href: '/menu/' },
    { label: 'Locations', href: '/locations/' },
    { label: 'Catering', href: '/catering/' },
    { label: 'Food Truck', href: '/food-truck/' },
    { label: 'Delivery', href: '/delivery/' },
    { label: 'Gift Cards', href: 'https://squareup.com/gift/VGM9XGMHSFH98/order', external: true },
    { label: 'Careers', href: '/careers/' },
]
const navItemClass = 'inline-block text-md font-bold tracking-wide lg:text-center whitespace-nowrap p-5 lg:hover:text-zestia-red-600'
const mobileNavItemClass = `block w-full px-[5%] py-5 ${navItemClass}`

export default function Header() {
    const [menuOpen, setMenuOpen] = useState(false)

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

                <div className="w-[160px] hidden md:flex justify-end flex-shrink-0">

                    {/* Order CTA */}
                    <a
                        href="https://zestia.craverapp.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 px-5 py-[10px] rounded-full border-2 border-zestia-red-500 bg-zestia-red-500 text-white text-m font-black uppercase tracking-wide hover:bg-zestia-red-600 hover:border-zestia-red-600 transition-colors whitespace-nowrap"
                    >
                        Order online
                    </a>
                </div>

                {/* Mobile hamburger */}
                <button
                    className="md:hidden text-zestia-red-500 p-2"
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