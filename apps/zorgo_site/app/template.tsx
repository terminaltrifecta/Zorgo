"use client"

import { animatePageIn } from "@/utils/animation";
import { useEffect } from "react"

export default function Template({ children }: { children: React.ReactNode }) {

    useEffect(() => {
        animatePageIn();
    }, [])
    return (
        <div>
            <div className="bar min-h-screen z-10 fixed top-0 left-0 w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[10%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[20%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[30%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[40%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[50%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[60%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[70%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[80%] w-[10%] bg-zirple-300"/>
            <div className="bar min-h-screen z-10 fixed top-0 left-[90%] w-[10%] bg-zirple-300"/>

            {children}
        </div>
    )
}