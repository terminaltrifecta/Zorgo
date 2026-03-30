import React from "react";
import Link from "next/link";
import Image from "next/image";
import { GsapFadeIn } from "@/components/motion/GsapFadeIn";

import { HandCard, SmartphoneDevice, PageFlip } from "iconoir-react";

const products = {
    pos: {
        icon: <HandCard color="white" width={24} height={24} strokeWidth={2} />,
        title: "The Zorgo POS",
        desc: "A simple, organized way to create and manage orders across one or multiple locations.",
    },

    kiosk: {
        icon: (
            <SmartphoneDevice
                color="white"
                width={24}
                height={24}
                strokeWidth={2}
            />
        ),
        title: "The Zorgo Kiosk",
        desc: "A sleek, intuitive ordering experience that makes it easy for customers.",
    },

    kds: {
        icon: <PageFlip color="white" width={24} height={24} strokeWidth={2} />,
        title: "The Zorgo KDS",
        desc: "An organized way to keep cooks focused and aware of what needs to be prepared next.",
    },
};

function ProductCard({ product }: { product: string }) {
    return (
        <Link href={"/" + product}>
            <div
                style={{
                    background: `linear-gradient(to left, #151519, #1E1E24)`,
                }}
                className="border border-faintWhite rounded-xl p-8 flex flex-col gap-2 shadow-lg hover:translate-x-[-10px] hover:border-white transition-all duration-200"
            >
                <div className="flex items-center gap-4">
                    {products[product].icon}
                    <p className="text-xl font-semibold">
                        {products[product].title}
                    </p>
                </div>

                <div className="h-[1px] bg-faintWhite w-full"></div>
                <p className="text-lg opacity-50 font-light">
                    {products[product].desc}
                </p>
            </div>
        </Link>
    );
}

export default function Page() {
    return (
        <div className="w-[80%] mx-auto pt-[25vh] pb-[10vh] flex flex-col gap-[10vh] md:pb-[20vh] md:gap-[20vh]">
            {/* Hero Section */}
            <GsapFadeIn
                className="flex flex-col gap-8 items-center"
                delay={0.05}
            >
                <p
                    className="text-5xl font-bold text-center md:text-6xl"
                    style={{
                        textShadow: "0 0 100px rgba(255,255,255,0.5)",
                    }}
                >
                    Where magic meets restaurants.
                </p>
                <p className="text-xl opacity-50 text-center font-light md:text-2xl">
                    One ecosystem for your restaurant that{" "}
                    <span className="font-bold">just works</span>.
                </p>
                <div className="flex gap-4 flex-col md:flex-row">
                    <Link href={"/contact"}>
                        <button className="bg-white w-full text-md text-primaryBg font-semibold px-8 py-3 rounded-full hover:opacity-80 hover:translate-y-[-2px] transition-all duration-200 md:text-xl md:w-fit">
                            Get started
                        </button>
                    </Link>
                    <Link href={"/contact"}>
                        <button className="bg-primaryBg border border-faintWhite w-full text-md px-8 py-3 rounded-full hover:opacity-80 hover:translate-y-[-2px] transition-all duration-200 md:text-xl md:w-fit">
                            Get in contact
                        </button>
                    </Link>
                </div>
            </GsapFadeIn>

            {/* Tablet Graphic */}
            <GsapFadeIn delay={0.1}>
                <Image
                    alt="tablet graphic"
                    src="/product-renders/tablet-falling.png"
                    width={5000}
                    height={5000}
                    className="w-full md:w-[80%] mx-auto"
                />
            </GsapFadeIn>

            {/* Product Cards */}
            <div className="flex flex-col gap-8 justify-center max-w-[1000px] mx-auto md:flex-row">
                <GsapFadeIn className="flex-1 flex flex-col gap-4">
                    <p
                        className="text-2xl font-bold text-center md:text-left md:text-4xl"
                        style={{
                            textShadow: "0 0 100px rgba(255,255,255,0.5)",
                        }}
                    >
                        Our Product Line
                    </p>
                    <p className="text-xl opacity-50 font-light text-center md:text-left md:text-2xl">
                        From the counter to the kitchen, Zorgo products help
                        every step of the way. Click on a product to learn more.
                    </p>
                </GsapFadeIn>
                <div className="flex-1 flex flex-col gap-4">
                    {Object.keys(products).map((product, idx) => (
                        <GsapFadeIn
                            key={product}
                            className="w-full"
                            delay={0.15 + idx * 0.08}
                        >
                            <ProductCard product={product} />
                        </GsapFadeIn>
                    ))}
                </div>
            </div>
        </div>
    );
}
