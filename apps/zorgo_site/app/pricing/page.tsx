"use client";
import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { GsapFadeIn } from "@/components/motion/GsapFadeIn";
import { twMerge } from "tailwind-merge";
import { CheckCircle } from "iconoir-react";

const PricingSwitch = ({
    monthly,
    setMonthly,
}: {
    monthly: boolean;
    setMonthly: (monthly: boolean) => void;
}) => {
    return (
        <div className="flex flex-row gap-2 items-center p-2 bg-primaryBg border border-faintWhite rounded-full">
            <button
                className={twMerge(
                    "py-2 px-4 rounded-full text-md font-semibold transition-all duration-200 md:text-xl",
                    monthly
                        ? "bg-white text-primaryBg"
                        : "bg-primaryBg text-white opacity-50",
                )}
                onClick={() => setMonthly(true)}
            >
                Monthly
            </button>
            <button
                className={twMerge(
                    "py-2 px-4 rounded-full text-md font-semibold transition-all duration-200 md:text-xl",
                    monthly
                        ? "bg-primaryBg text-white opacity-50"
                        : "bg-white text-primaryBg",
                )}
                onClick={() => setMonthly(false)}
            >
                Yearly (15% off)
            </button>
        </div>
    );
};

const pricingOptions = [
    {
        name: "Starter",
        desc: "For single-location restaurants seeking growth.",
        monthlyBase: 100,
        monthlyLocationFee: 50,
        yearlyBase: 100 * 12 * 0.85,
        yearlyLocationFee: 50 * 12 * 0.85,
        perks: ["Perk of tier", "Perk of tier", "Perk of tier", "Perk of tier"],
        glow: false,
    },
    {
        name: "Expansion",
        desc: "For multi-location teams that like to move fast.",
        monthlyBase: 100,
        monthlyLocationFee: 50,
        yearlyBase: 100 * 12 * 0.85,
        yearlyLocationFee: 50 * 12 * 0.85,
        perks: [
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
        ],
        glow: false,
    },
    {
        name: "Franchise",
        desc: "For large operators who need enterprise-grade control.",
        monthlyBase: 100,
        monthlyLocationFee: 50,
        yearlyBase: 100 * 12 * 0.85,
        yearlyLocationFee: 50 * 12 * 0.85,
        perks: [
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
            "Perk of tier",
        ],
        glow: true,
    },
];

const PricingCard = ({
    option,
    monthly,
}: {
    option: (typeof pricingOptions)[0];
    monthly: boolean;
}) => {
    return (
        <div
            className={twMerge(
                "max-w-[350px] h-fit border border-faintWhite rounded-2xl p-8 flex flex-col gap-2",
                option.glow && "border-white",
            )}
            style={{
                background: `linear-gradient(to bottom, #151519, #1E1E24)`,
                ...(option.glow && {
                    boxShadow: "0 0 100px 0 rgba(255,255,255,0.25)",
                }),
            }}
        >
            <p className="text-2xl font-semibold">{option.name}</p>
            <p className="text-lg font-light opacity-50">{option.desc}</p>
            <div className="bg-faintWhite h-[1px] w-full"></div>
            <div className="flex flex-col gap-2 my-6">
                <p className="text-6xl font-bold">
                    ${monthly ? option.monthlyBase : option.yearlyBase}
                </p>
                <p className="text-lg font-light opacity-75">
                    + $
                    {monthly
                        ? option.monthlyLocationFee
                        : option.yearlyLocationFee}{" "}
                    per additional location
                </p>
            </div>
            {option.perks.map((perk, index) => (
                <div
                    key={`${option.name}-perk-${index}`}
                    className="flex flex-row gap-2 items-center opacity-75"
                >
                    <CheckCircle
                        color="white"
                        width={24}
                        height={24}
                        strokeWidth={2}
                    />
                    <p className="text-lg font-light">{perk}</p>
                </div>
            ))}
        </div>
    );
};

export default function Page() {
    const [monthly, setMonthly] = useState(true);
    return (
        <div className="w-[80%] mx-auto py-[10vh] flex flex-col gap-[10vh] md:pb-[20vh] md:gap-[20vh]">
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
                    Find the plan for you.
                </p>
                <p className="text-xl opacity-50 text-center font-light md:text-2xl max-w-[600px] mx-auto">
                    Our transaction fees stay{" "}
                    <span className="font-bold">lower</span> than third-party
                    delivery platforms, designed to be{" "}
                    <span className="font-bold">cheaper</span> than the average
                    cashier’s wages.
                </p>
                <PricingSwitch monthly={monthly} setMonthly={setMonthly} />
            </GsapFadeIn>
            {/* Pricing Cards */}
            <GsapFadeIn className="flex flex-col gap-8" delay={0.1}>
                <div className="flex flex-col gap-8 md:flex-row md:gap-4 justify-center">
                    {pricingOptions.map((option) => (
                        <PricingCard
                            key={option.name}
                            option={option}
                            monthly={monthly}
                        />
                    ))}
                </div>
            </GsapFadeIn>

            <GsapFadeIn
                className="flex flex-col gap-8 items-center"
                delay={0.2}
            >
                <p
                    className="text-2xl font-bold text-center md:text-4xl"
                    style={{
                        textShadow: "0 0 100px rgba(255,255,255,0.5)",
                    }}
                >
                    Like what you see?
                </p>
                <Link href={"/contact"}>
                    <button className="bg-white w-full text-md text-primaryBg font-semibold px-8 py-3 rounded-full hover:opacity-80 hover:translate-y-[-2px] transition-all duration-200 md:text-xl md:w-fit">
                        Get started
                    </button>
                </Link>
            </GsapFadeIn>
        </div>
    );
}
