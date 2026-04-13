"use client";
import Image from "next/image";
import Button from "./Button";


export default function Hero() {

    return (
        <div>
            <Image
                src="/static/assets/BurgerWithDrink.jpeg"
                alt="Frontera Grill"
                width={1920}
                height={1080}
                className="block h-[30rem] w-full object-cover md:h-[42rem]"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-fronteraBlack via-fronteraBlack/25 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 translate-y-1/3">
                <div className="content-container">
                    <div className="max-w-sm rotate-[-2deg] space-y-4 border border-[#dcc7a7] bg-fronteraWhite px-5 py-5 text-fronteraBlack shadow-[0_14px_30px_rgba(0,0,0,0.35)] md:px-6">
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-fronteraRed-500">
                            Fresh Off The Griddle
                        </p>
                        <p className="text-base leading-7 text-fronteraBlack">
                            Tacos, burritos, and diner favorites written up like tonight&apos;s specials.
                        </p>
                        <Button url="/menu" text="View Menu" />
                    </div>
                </div>
            </div>
        </div>

    )

}