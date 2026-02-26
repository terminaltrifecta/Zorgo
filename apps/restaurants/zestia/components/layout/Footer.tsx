import Link from 'next/link'

const navCol1 = [
    { label: 'Menu', href: '/menu/' },
    { label: 'Locations', href: '/locations/' },
    { label: 'Catering', href: '/catering/' },
    { label: 'Food Truck', href: '/food-truck/' },
    { label: 'Delivery', href: '/delivery/' },
]

const navCol2 = [
    { label: 'Gift Cards', href: 'https://squareup.com/gift/VGM9XGMHSFH98/order', external: true },
    { label: 'Careers', href: '/careers/' },
    { label: 'About', href: '/about/' },
    { label: 'Contact', href: '/contact-zestia/' },
]

const socialLinks = [
    {
        label: 'Facebook',
        href: 'https://www.facebook.com/zestiagreekstreetfood/',
        svg: (
            <svg viewBox="0 0 512 512" className="w-5 h-5 fill-white" aria-hidden="true">
                <path d="M504 256C504 119 393 8 256 8S8 119 8 256c0 123.78 90.69 226.38 209.25 245V327.69h-63V256h63v-54.64c0-62.15 37-96.48 93.67-96.48 27.14 0 55.52 4.84 55.52 4.84v61h-31.28c-30.8 0-40.41 19.12-40.41 38.73V256h68.78l-11 71.69h-57.78V501C413.31 482.38 504 379.78 504 256z" />
            </svg>
        ),
    },
    {
        label: 'Instagram',
        href: 'https://www.instagram.com/zestiagreekstreetfood/',
        svg: (
            <svg viewBox="0 0 448 512" className="w-5 h-5 fill-white" aria-hidden="true">
                <path d="M224.1 141c-63.6 0-114.9 51.3-114.9 114.9s51.3 114.9 114.9 114.9S339 319.5 339 255.9 287.7 141 224.1 141zm0 189.6c-41.1 0-74.7-33.5-74.7-74.7s33.5-74.7 74.7-74.7 74.7 33.5 74.7 74.7-33.6 74.7-74.7 74.7zm146.4-194.3c0 14.9-12 26.8-26.8 26.8-14.9 0-26.8-12-26.8-26.8s12-26.8 26.8-26.8 26.8 12 26.8 26.8zm76.1 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM398.8 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z" />
            </svg>
        ),
    },
    {
        label: 'TikTok',
        href: 'https://www.tiktok.com/@zestiagreekstreetfood',
        svg: (
            <svg viewBox="0 0 448 512" className="w-5 h-5 fill-white" aria-hidden="true">
                <path d="M448,209.91a210.06,210.06,0,0,1-122.77-39.25V349.38A162.55,162.55,0,1,1,185,188.31V278.2a74.62,74.62,0,1,0,52.23,71.18V0l88,0a121.18,121.18,0,0,0,1.86,22.17h0A122.18,122.18,0,0,0,381,102.39a121.43,121.43,0,0,0,67,20.14Z" />
            </svg>
        ),
    },
]

export default function Footer() {
    return (
        <footer className="mt-0">

            {/* App download banner — red */}
            <div className="bg-[#D91418] rounded-[20px] mx-auto max-w-[1000px] my-[120px] px-[60px] py-[60px] flex flex-col md:flex-row items-center justify-center gap-10 text-center shadow-[0_0_100px_0px_rgba(242,134,182,0.5)]">
                <h2 className="text-white text-[40px] md:text-[30px] font-black leading-tight max-w-[66%]">
                    Download the app, claim your free gyro.
                </h2>
                <div className="flex flex-col items-center gap-2">
                    <a
                        href="https://www.craverapp.com/apps/zestia"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-[30px] py-5 rounded-full border-2 border-white bg-[#D91418] text-white text-sm font-black uppercase tracking-wide hover:bg-white hover:text-[#D91418] transition-colors"
                    >
                        download now
                    </a>
                    <p className="text-white text-xs">
                        Use code <strong>FIRSTGYROFREE</strong> at checkout.
                    </p>
                    <p className="text-white text-xs">Terms and conditions apply.</p>
                </div>
            </div>

            {/* Newsletter banner — dark red */}
            <div className="bg-[#A30F12] rounded-[20px] mx-auto max-w-[1000px] mb-[120px] px-[60px] py-[30px] flex flex-col md:flex-row items-center justify-between gap-10">
                <h2 className="text-white text-[22px] font-black leading-snug max-w-[66%]">
                    Can&apos;t get enough? Join our newsletter and gain access to exclusive offers.
                </h2>
                <a
                    href="https://squareup.com/customer-programs/enroll/UHeJs6cZPBeK"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-[30px] py-5 rounded-full border-2 border-white bg-[#A30F12] text-white text-sm font-black uppercase tracking-wide hover:bg-white hover:text-[#A30F12] transition-colors whitespace-nowrap"
                >
                    Sign me up
                </a>
            </div>

            {/* Nav + social row */}
            <div className="max-w-[1000px] mx-auto px-5 pb-[120px] flex flex-col md:flex-row items-start gap-10">

                {/* Mobile: Order CTA */}
                <div className="md:hidden w-full">
                    <a
                        href="https://zestia.craverapp.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full text-center px-[30px] py-5 rounded-full bg-[#D91418] border-2 border-[#D91418] text-white text-sm font-black uppercase tracking-wide hover:bg-[#A30F12] hover:border-[#A30F12] transition-colors"
                    >
                        Start your order
                    </a>
                </div>

                {/* Nav columns */}
                <nav aria-label="Footer navigation" className="flex-1 flex flex-row gap-10 flex-wrap">
                    <ul className="flex flex-col gap-2">
                        {navCol1.map((link) => (
                            <li key={link.href}>
                                <Link
                                    href={link.href}
                                    className="text-black text-xs font-bold tracking-wide hover:text-[#D91418] transition-colors"
                                >
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <ul className="flex flex-col gap-2">
                        {navCol2.map((link) => (
                            <li key={link.href}>
                                {link.external ? (
                                    <a
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-black text-xs font-bold tracking-wide hover:text-[#D91418] transition-colors"
                                    >
                                        {link.label}
                                    </a>
                                ) : (
                                    <Link
                                        href={link.href}
                                        className="text-black text-xs font-bold tracking-wide hover:text-[#D91418] transition-colors"
                                    >
                                        {link.label}
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </nav>

                {/* Social icons */}
                <div className="flex flex-row gap-[14px] items-center">
                    {socialLinks.map((s) => (
                        <a
                            key={s.href}
                            href={s.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-8 h-8 rounded-full bg-[#D91418] flex items-center justify-center hover:bg-[#A30F12] transition-colors"
                            aria-label={s.label}
                        >
                            <span className="sr-only">{s.label}</span>
                            {s.svg}
                        </a>
                    ))}
                </div>
            </div>

            {/* Divider + copyright */}
            <div className="max-w-[1000px] mx-auto px-5 pb-10">
                <hr className="border-[#D91418] mb-4" />
                <p className="text-[#D91418] text-xs text-center md:text-left">
                    Copyright &copy; 2026 Zestia. All Rights Reserved.
                    <br />
                    Made with Magic by{' '}
                    <a
                        href="https://zorgotech.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                    >
                        Zorgo LLC.
                    </a>{' '}
                    Design by Modish Creative Co.
                </p>
            </div>
        </footer>
    )
}