"use client";
import Image from "next/image";
import Link from "next/link";

export default function Hero() {
    return (
        <div>
            <div className="h-[80vh] w-full relative flex flex-col overflow-hidden">

                {/* Background image */}
                <div className="absolute w-full h-full">
                    <Image
                        src="/static/assets/slideshow/interior.jpg"
                        alt="Amigos Street Tacos"
                        width={1000}
                        height={1000}
                        className="w-full h-full object-cover"
                    />
                </div>

                <div className="absolute w-full h-full bg-gradient-to-b from-black/60 via-black/20 to-transparent z-[1]" />

                <div className="absolute w-full h-full bg-gradient-to-t from-black/60 via-black/10 to-transparent z-[1]" />

                <div className="flex-1 z-10 flex flex-col justify-center items-center py-4">
                    <p
                        className="text-white/90 text-sm tracking-widest uppercase font-medium"
                        style={{ textShadow: "0 1px 4px rgba(0,0,0,0.8)" }}
                    >
                        A Taste of Mexico, Close to Home
                    </p>
                    <h1
                        className="text-yellow-500 text-3xl font-bold"
                        style={{ textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}
                    >
                        Amigos Street Tacos
                    </h1>
                </div>

                <div className="flex-[3] bg-transparent z-10" />

                <Link
                    href="/menu"
                    className="mx-6 mb-8 z-10 no-underline rounded-2xl flex items-center justify-center gap-3
                    bg-red-600
                    shadow-[0_4px_24px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.15)]
                    py-5
                    active:scale-95 active:brightness-90 transition-all duration-150"
                >
                    <span className="text-white text-2xl font-black tracking-widest uppercase">
                        Order Online
                    </span>
                </Link>

            </div>
        </div>
    );
}