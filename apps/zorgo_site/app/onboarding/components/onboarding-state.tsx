"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { useRouter, usePathname } from "next/navigation";

import IntroSection from "./onbarding-sections/introduction";
import FranchiseInfoSection from "./onbarding-sections/franchise-info";
import MenuSection from "./onbarding-sections/menu";
import LocationSection from "./onbarding-sections/locations";
import CompleteSection from "./onbarding-sections/complete";
import Image from "next/image";

export default function OnboardingStatePage(){

    const router = useRouter();  
    
    const [canProceed, setCanProceed] = useState(false);
    const sections = ["Introduction", "Franchise", "Menu", "Locations", "Complete"];
    const [section, setSection] = useState(0);

    const sectionComps = [
        <IntroSection setCanProceed={setCanProceed}/>,
        <FranchiseInfoSection setCanProceed={setCanProceed}/>,
        <MenuSection setCanProceed={setCanProceed}/>,
        <LocationSection setCanProceed={setCanProceed}/>,
        <CompleteSection setCanProceed={setCanProceed}/>,
    ]
    const page = sectionComps[section];

    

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

            <div className="flex w-[80%] m-auto justify-end gap-2 pt-10">
                <button
                    onClick={section != 0?()=>setSection(section-1):()=>{}}
                    className={" bg-fontColor p-2 px-8 rounded-xl flex items-center " + (section == 0?"opacity-25":"")}
                >
                    <Image alt="left icon" src="/left.svg" width={100} height={100} className="w-6"/>
                    <p className="text-white text-xl">Prev</p>
                    
                </button>
                
                {section != sections.length-1?
                <button
                    onClick={canProceed?()=>setSection(section+1):()=>{}}
                    className={" bg-zirple-200 p-2 px-8 rounded-xl flex items-center " + (canProceed?"":"opacity-25")}
                >
                    <p className="text-white text-xl">Next</p>
                    <Image alt="right icon" src="/right.svg" width={100} height={100} className="w-6"/>
                </button>
                
                :

                <button
                    onClick={() => {}}
                    className="text-white text-xl bg-zirple-200 p-2 px-8 rounded-xl"
                >Complete</button>

                }
            </div>
        </div>
    )
}