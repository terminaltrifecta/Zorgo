"use client";
import * as React from "react";
import Image from "next/image";
import { GsapFadeIn } from "../motion/GsapFadeIn";
import { twMerge } from "tailwind-merge";
import { CheckCircle } from "iconoir-react";

interface ProductPageProps {
    page: string;
}

const pageData = {
    pos: {
        title: "The Zorgo POS System",
        desc: "The Zorgo POS gives restaurants a simple, organized way to create and manage orders across one or multiple locations, with clear displays and easy filtering between active and past tickets. With seamless device management for printers and other hardware, it keeps operations running smoothly from a single interface.",
        features: [
            "Easily view orders in an organized, easy-to-read fashion.",
            "Quickly create new orders from the menu.",
            "Seamlessly connect to printers and other devices.",
        ],
        screenshots: [
            "/product-screenshots/pos1.png",
            "/product-screenshots/pos2.png",
        ],
        orientation: "horizontal",
    },

    kiosk: {
        title: "The Zorgo Kiosk",
        desc: "The Zorgo Kiosk offers a sleek, intuitive ordering experience that makes it easy for customers to browse, customize, and check out smoothly. With built-in customer recognition, it personalizes each visit and helps restaurants identify and reward their most loyal guests.",
        features: [
            "Every item is organized and presented in a modern, sleek UI.",
            "An intuitive interface for customizing items.",
            "A unique, tailored experience for every customer.",
        ],
        screenshots: [
            "/product-screenshots/kiosk1.png",
            "/product-screenshots/kiosk2.png",
        ],
        orientation: "vertical",
    },

    kds: {
        title: "The Zorgo Kitchen Display System",
        desc: "The Zorgo Kitchen Display System streamlines back-of-house operations by organizing orders clearly and allowing cooks to manage them with quick, intuitive gestures. With customizable layouts and real-time item tracking, it keeps kitchens efficient, focused, and always aware of what needs to be prepared next.",
        features: [
            "Track the age of every order and stay aware of overdue ones.",
            "Cross out items with a single tap. Remove entire orders with a double tap on the header.",
            "Stay aware of all needs and priorities on the sidebar.",
        ],
        screenshots: [
            "/product-screenshots/kds1.png",
            "/product-screenshots/kds2.png",
        ],
        orientation: "horizontal",
    },
};

export default function ProductPage({ page }: ProductPageProps) {
    return (
        <div className="w-[80%] max-w-[1000px] mx-auto py-[10vh] min-h-[100vh] flex flex-col gap-[10vh]">
            {/* Title and Description */}
            <GsapFadeIn className="flex flex-col gap-8" delay={0.05}>
                <p
                    className="text-5xl font-bold md:text-6xl"
                    style={{
                        textShadow: "0 0 100px rgba(255,255,255,0.5)",
                    }}
                >
                    {pageData[page].title}
                </p>
                <p className="text-xl opacity-50 font-light md:text-2xl">
                    {pageData[page].desc}
                </p>
            </GsapFadeIn>

            {/* Features */}
            <GsapFadeIn
                className="flex flex-col gap-2 md:justify-center md:flex-row"
                delay={0.1}
            >
                {pageData[page].features.map((feature, idx) => (
                    <div
                        className="flex flex-1 flex-row gap-4 items-center p-4 rounded-xl bg-lighterBg border-2 border-transparent hover:border-faintWhite hover:translate-y-[-2px] transition-all duration-200"
                        key={idx}
                    >
                        <CheckCircle
                            color="white"
                            width={30}
                            height={30}
                            strokeWidth={2}
                            className="shrink-0"
                        />
                        <p className="text-white text-lg font-light">
                            {feature}
                        </p>
                    </div>
                ))}
            </GsapFadeIn>

            {/* Screenshots */}
            <GsapFadeIn delay={0.1}>
                <div
                    className={twMerge(
                        "flex flex-col md:flex-row gap-4",
                        pageData[page].orientation === "horizontal" &&
                            "md:flex-col",
                    )}
                >
                    <div
                        className={twMerge(
                            pageData[page].orientation === "vertical" &&
                                "md:flex-1",
                        )}
                    >
                        <Image
                            alt="screenshot"
                            src={pageData[page].screenshots[0]}
                            width={2000}
                            height={2000}
                            className="w-full border-4 border-[rgba(255,255,255,0.3)] rounded-2xl"
                        />
                    </div>

                    <div
                        className={twMerge(
                            pageData[page].orientation === "vertical" &&
                                "md:flex-1",
                        )}
                    >
                        <Image
                            alt="screenshot"
                            src={pageData[page].screenshots[1]}
                            width={2000}
                            height={2000}
                            className="w-full border-4 border-[rgba(255,255,255,0.3)] rounded-2xl"
                        />
                    </div>
                </div>
            </GsapFadeIn>
        </div>
    );
}
