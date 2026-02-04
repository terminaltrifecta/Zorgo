"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { useRouter, usePathname } from "next/navigation";

export default function OnboardingStatePage(){

    const router = useRouter();  
    
    const sections = ["Introduction", "Franchise Info", "Menu", "Locations", "Complete"];
    const [section, setSection] = useState(0);

    let page = <></>;

    if (section == 0){
        page = (
            <div className="py-20">
                <p className="text-center text-7xl font-bold text-fontColor">Welcome to Zorgo 👋</p>
                <p className="text-center font-xl text-fontColor opacity-75 w-[80%] max-w-[600px] m-auto my-10">Before we can start working together, there’s some information we need to collect about your franchise. This shouldn’t take more than 15 minutes of your time.</p>
            </div>
        )
    }
    return (
        <div className="p-8">

            <div className="flex gap-4 w-[80%] m-auto pb-10">
                {sections.map((cur,index) => (
                    <div
                        key={index}
                        className="flex-1"
                    >
                        <p className={"text-center text-xl text-fontColor font-semibold " + (index <= section?"":"opacity-75")}>{cur}</p>
                        <div className={"h-4 rounded-full " + (index <= section?"bg-zirple-200 shadow-md":"bg-secondaryBg")}></div>
                    </div>
                ))}
            </div>

            {page}

            <div className="flex w-[80%] m-auto justify-end gap-2">
                <button
                    onClick={section != 0?()=>setSection(section-1):()=>{}}
                    className={"text-white text-xl bg-fontColor p-2 px-8 rounded-xl " + (section == 0?"opacity-25":"")}
                >Prev</button>
                <button
                    onClick={section != sections.length-1?()=>setSection(section+1):()=>{}}
                    className={"text-white text-xl bg-zirple-200 p-2 px-8 rounded-xl " + (section == sections.length-1?"opacity-25":"")}
                >Next</button>
            </div>
        </div>
    )
}