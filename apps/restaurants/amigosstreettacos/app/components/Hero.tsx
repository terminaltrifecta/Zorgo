"use client";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Button from "./Button";

export default function Hero() {
    const router = useRouter();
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

                <div
                    className="mb-8 z-10 flex justify-center items-center  w-full h-24 px-6 py-2"
                >
                    <Button variant="red" className="w-full h-full lg:w-[60%]" onClick={() => router.push("/menu")} >
                        Order Online
                    </Button>
                </div>

            </div>
        </div>
    );
}