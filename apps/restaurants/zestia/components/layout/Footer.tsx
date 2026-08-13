import Link from 'next/link'
import Button from "../Button"
import { Heart } from 'lucide-react'

const navLinkClass = "text-zestia-red-500 h-[5vh] content-center text-lg block w-full text-center font-bold tracking-wide hover:text-zestia-red-600 transition-colors"

/*
    { label: 'Food Truck', href: '/food-truck/' },
    { label: 'Delivery', href: '/delivery/' },
    { label: 'Careers', href: '/careers/' },
    { label: 'About', href: '/about/' },
    { label: 'Contact', href: '/contact-zestia/' },
*/

const navCol1 = [
    { label: 'Menu', href: '/menu/' },
    { label: 'Locations', href: '/locations/' },
    { label: 'About', href: '/about/' },

]

const navCol2 = [
    { label: 'Gift Cards', href: 'https://squareup.com/gift/VGM9XGMHSFH98/order', external: true },
    { label: 'Catering', href: '/catering/' },
    { label: 'Food Truck', href: '/food-truck/' },



]

const allNavLinks = [...navCol1, ...navCol2]

const desktopLinkClass = "text-zestia-red-500 font-bold tracking-wide hover:text-zestia-red-600 transition-colors px-3 py-2 whitespace-nowrap inline-block"

const socialLinks = [
    {
        label: 'Facebook',
        href: 'https://www.facebook.com/zestiagreekstreetfood/',
        svg: (
            <svg viewBox="0 0 512 512" className="w-[4vh] h-[4vh] fill-white" aria-hidden="true">
                <path d="M504 256C504 119 393 8 256 8S8 119 8 256c0 123.78 90.69 226.38 209.25 245V327.69h-63V256h63v-54.64c0-62.15 37-96.48 93.67-96.48 27.14 0 55.52 4.84 55.52 4.84v61h-31.28c-30.8 0-40.41 19.12-40.41 38.73V256h68.78l-11 71.69h-57.78V501C413.31 482.38 504 379.78 504 256z" />
            </svg>
        ),
    },
    {
        label: 'Instagram',
        href: 'https://www.instagram.com/zestiagreekstreetfood/',
        svg: (
            <svg viewBox="0 0 448 512" className="w-[4vh] h-[4vh] fill-white" aria-hidden="true">
                <path d="M224.1 141c-63.6 0-114.9 51.3-114.9 114.9s51.3 114.9 114.9 114.9S339 319.5 339 255.9 287.7 141 224.1 141zm0 189.6c-41.1 0-74.7-33.5-74.7-74.7s33.5-74.7 74.7-74.7 74.7 33.5 74.7 74.7-33.6 74.7-74.7 74.7zm146.4-194.3c0 14.9-12 26.8-26.8 26.8-14.9 0-26.8-12-26.8-26.8s12-26.8 26.8-26.8 26.8 12 26.8 26.8zm76.1 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM398.8 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z" />
            </svg>
        ),
    },
    {
        label: 'TikTok',
        href: 'https://www.tiktok.com/@zestiagreekstreetfood',
        svg: (
            <svg viewBox="0 0 448 512" className="w-[4vh] h-[4vh] fill-white" aria-hidden="true">
                <path d="M448,209.91a210.06,210.06,0,0,1-122.77-39.25V349.38A162.55,162.55,0,1,1,185,188.31V278.2a74.62,74.62,0,1,0,52.23,71.18V0l88,0a121.18,121.18,0,0,0,1.86,22.17h0A122.18,122.18,0,0,0,381,102.39a121.43,121.43,0,0,0,67,20.14Z" />
            </svg>
        ),
    },
]

export default function Footer() {
    return (
        <footer className="mt-0   md:max-w-[75vw] flex mx-auto flex-col">

            {/* Newsletter banner — dark red */}
            <div className="bg-zestia-red-600 p-10  shadow-lg mx-[3vh] rounded-[30px] pt-10 mb-[5vh] mt-[5vh]  flex flex-col md:flex-row items-center justify-between gap-4">
                <h2 className="text-white text-[22px] text-2xl font-black  leading-snug max-w-[60vh]">
                    Can&apos;t get enough? Join our newsletter and gain access to exclusive offers.
                </h2>

                <Button
                    text="Sign me up"
                    url="https://squareup.com/customer-programs/enroll/UHeJs6cZPBeK"
                    variant='ghost'
                />
            </div>

            <div className="md:hidden max-w-[1000px] mx-auto px-5 pb-[120px] flex flex-col gap-10 ">

                <Button
                    text="Start your order"
                    url="https://zestia.craverapp.com/"
                />

                <nav aria-label="Footer navigation" className="flex flex-row w-full  ">
                    <ul className="flex-1 flex flex-col gap-2">
                        {navCol1.map((link) => (
                            <li key={link.href} className="w-full">
                                <Link href={link.href} className={navLinkClass}>{link.label}</Link>
                            </li>
                        ))}
                    </ul>
                    <ul className="flex-1 flex flex-col gap-2">
                        {navCol2.map((link) => (
                            <li key={link.href} className="w-full">
                                {link.external ? (
                                    <a href={link.href} target="_blank" rel="noopener noreferrer" className={navLinkClass}>{link.label}</a>
                                ) : (
                                    <Link href={link.href} className={navLinkClass}>{link.label}</Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="flex flex-row gap-[5vw] items-center justify-center w-full ">
                    {socialLinks.map((s) => (
                        <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer"
                            className="w-[6vh] h-[6vh] rounded bg-[#D91418] flex items-center justify-center hover:bg-[#A30F12] transition-colors"
                            aria-label={s.label}>
                            <span className="sr-only">{s.label}</span>
                            {s.svg}
                        </a>
                    ))}
                </div>
            </div>

            {/**desktop */}
            <div className=" hidden md:block w-full  px-5 pb-[5vh]  justify-start align-start content-start items-start ">
                <div className="flex flex-row items-center justify-between gap-6 content-start green-500">
                    <nav aria-label="Footer navigation">
                        <ul style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', listStyle: 'none', margin: 0, padding: 0 }}>
                            {allNavLinks.map((link) => (
                                <li key={link.href} style={{ display: 'inline-block' }}>
                                    {'external' in link && link.external ? (
                                        <a href={link.href} target="_blank" rel="noopener noreferrer" className={desktopLinkClass}>{link.label}</a>
                                    ) : (
                                        <Link href={link.href} className={desktopLinkClass}>{link.label}</Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="flex flex-row gap-4 lg:justify-end  ">
                        {socialLinks.map((s) => (
                            <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer"
                                className="w-[6vh] h-[6vh] rounded bg-[#D91418] flex items-center justify-center hover:bg-[#A30F12] transition-colors"
                                aria-label={s.label}>
                                <span className="sr-only">{s.label}</span>
                                {s.svg}
                            </a>
                        ))}
                    </div>
                </div>
            </div>

            <hr className="border-t border-zestia-red-500 mx-5 py-[3vh]" />



            <div className="w-full h-[15vh] mx-auto px-5 text-[#D91418] text-s">
                <p className="  w-full md:text-center">
                    Copyright &copy; 2026 Zestia. All Rights Reserved.
                </p>

                <br />

                <div className="flex flex-col md:flex-row">

                    <div className=" flex-1">
                        Powered with &lt;3 by{' '}
                        <a
                            href="https://zorgotech.com"
                            target="_blank" rel="noopener noreferrer"
                            className="underline hover:text-zestia-red-600"
                        >
                            Zorgo Inc.
                        </a>
                    </div>

                    <div className=" flex-1 md:text-end">
                        Branded and styled by{' '}
                        <a
                            href="https://modishcreative.com"
                            target="_blank" rel="noopener noreferrer"
                            className="underline hover:text-zestia-red-600"
                        >
                            Modish Creative Co.
                        </a>
                    </div>





                </div>


            </div>
        </footer>
    )
}