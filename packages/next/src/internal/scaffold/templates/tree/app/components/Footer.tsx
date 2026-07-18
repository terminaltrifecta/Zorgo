import Link from "next/link";

export default function Footer() {
    const pages = [
        {
            name: "Home",
            href: "/",
        },
        {
            name: "Locations",
            href: "/locations",
        },
        {
            name: "Menu",
            href: "/menu",
        },
        {
            name: "Privacy Policy",
            href: "/privacy",
        },
        {
            name: "Terms of Service",
            href: "/terms",
        },
    ];
    return (
        <footer className="w-full p-6 bg-background-recessed flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
                {pages.map((page) => (
                    <Link
                        href={page.href}
                        key={page.name}
                        className="text-md opacity-50 hover:opacity-100 transition-opacity duration-300 font-semibold"
                    >
                        {page.name}
                    </Link>
                ))}
            </div>
            <p className="text-md">
                <span className="opacity-75">Made with ❤️ by </span>
                <Link
                    href="https://zorgotech.com"
                    className="opacity-75 hover:opacity-100 transition-opacity duration-300 font-semibold"
                >
                    Zorgo
                </Link>
            </p>
        </footer>
    );
}
