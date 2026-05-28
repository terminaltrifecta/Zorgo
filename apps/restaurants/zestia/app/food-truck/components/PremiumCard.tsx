"use client"
import { packages } from "@/lib/foodTruck";
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function PremiumCard() {
    const router = useRouter();
    const pkg = packages[2]!;

    return (
        <div
            className="
                w-full flex flex-col md:flex-row
                bg-zestia-red-500 rounded-xl overflow-hidden shadow-xl
                h-[65vh] md:h-80
                hover:cursor-pointer hover:shadow-2xl
                transition-all duration-300 select-none
                active:scale-95 active:shadow-md
            "
            onClick={() => router.push(`food-truck/${menuItemNameToSlug(pkg.name)}`)}
        >
            {/* Image — top on mobile, left on md+ */}
            <div className="relative flex-[3] md:flex-[3]">
                <Image
                    src="/images/tier3.png"
                    alt={pkg.name}
                    fill
                    className="object-cover"
                    priority
                />
            </div>

            {/* Content — bottom on mobile, right on md+ */}
            <div className="flex flex-col justify-center gap-2 flex-1 md:flex-[2] text-white p-6 md:p-10">
                <span className="text-xs font-extrabold uppercase tracking-widest text-white/60">
                    Most Popular
                </span>
                <h2 className="text-3xl font-extrabold text-white leading-tight">
                    {pkg.name}
                </h2>
                <p className="text-white/80 leading-relaxed">
                    {pkg.description}
                </p>
            </div>
        </div>
    )
}
