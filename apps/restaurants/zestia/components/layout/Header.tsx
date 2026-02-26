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

export default function Header() {
    const [menuOpen, setMenuOpen] = useState(false)

    return (
        <header className="sticky top-0 z-50 bg-white shadow-sm">
            <div className="max-w-[1000px] mx-auto px-5 flex items-center justify-between min-h-[85px] md:min-h-[75px]">

                {/* Logo */}
                <Link href="/" className="flex-shrink-0">
                    <Image
                        src="/images/logo.png"
                        alt="Zestia Flame Logo"
                        width={300}
                        height={276}
                        className="h-[62px] w-auto"
                        priority
                    />
                </Link>

                {/* Desktop nav */}
                <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
                    <ul className="flex items-center gap-6">
                        {navLinks.map((link) => (
                            <li key={link.href}>
                                {link.external ? (
                                    <a
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-black text-sm font-bold uppercase tracking-wide hover:text-[#D91418] transition-colors"
                                    >
                                        {link.label}
                                    </a>
                                ) : (
                                    <Link
                                        href={link.href}
                                        className="text-black text-sm font-bold uppercase tracking-wide hover:text-[#D91418] transition-colors"
                                    >
                                        {link.label}
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>

                    {/* Order CTA — hidden on mobile per original */}
                    <a
                        href="https://zestia.craverapp.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 px-5 py-[10px] rounded-full border-2 border-[#D91418] bg-[#D91418] text-white text-xs font-black uppercase tracking-wide hover:bg-[#A30F12] hover:border-[#A30F12] transition-colors whitespace-nowrap"
                    >
                        Order online
                    </a>
                </nav>

                {/* Mobile hamburger */}
                <button
                    className="md:hidden text-[#D91418] p-2"
                    aria-label="Menu Toggle"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((prev) => !prev)}
                >
                    {menuOpen ? (
                        <svg viewBox="0 0 1000 1000" className="w-7 h-7 fill-current" aria-hidden="true">
                            <path d="M742 167L500 408 258 167C246 154 233 150 217 150 196 150 179 158 167 167 154 179 150 196 150 212 150 229 154 242 171 254L408 500 167 742C138 771 138 800 167 829 196 858 225 858 254 829L496 587 738 829C750 842 767 846 783 846 800 846 817 842 829 829 842 817 846 804 846 783 846 767 842 750 829 737L588 500 833 258C863 229 863 200 833 171 804 137 775 137 742 167Z" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 448 512" className="w-7 h-7 fill-current" aria-hidden="true">
                            <path d="M16 132h416c8.837 0 16-7.163 16-16V76c0-8.837-7.163-16-16-16H16C7.163 60 0 67.163 0 76v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16z" />
                        </svg>
                    )}
                </button>
            </div>

            {/* Mobile dropdown */}
            {menuOpen && (
                <nav aria-label="Mobile navigation" className="md:hidden bg-white border-t border-gray-100">
                    <ul>
                        {navLinks.map((link) => (
                            <li key={link.href} className="border-b border-[#C6DEF3]">
                                {link.external ? (
                                    <a
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block px-[5%] py-5 text-black text-sm font-bold uppercase tracking-wide hover:text-[#D91418] transition-colors"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        {link.label}
                                    </a>
                                ) : (
                                    <Link
                                        href={link.href}
                                        className="block px-[5%] py-5 text-black text-sm font-bold uppercase tracking-wide hover:text-[#D91418] transition-colors"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        {link.label}
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </header>
    )
}