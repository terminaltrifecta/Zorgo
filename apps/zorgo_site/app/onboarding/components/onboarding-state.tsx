"use client"
import React, { useState, useRef } from "react";
import { OnboardingStore } from "@zorgo";
import Image from "next/image";

import IntroSection from "./onbarding-sections/introduction";
import FranchiseInfoSection from "./onbarding-sections/franchise-info";
import MenuSection from "./onbarding-sections/menu";
import LocationSection from "./onbarding-sections/locations";
import CompleteSection from "./onbarding-sections/complete";

export default function OnboardingStatePage(){
    const currentStep = OnboardingStore((state) => state.currentStep);
    const isLoading = OnboardingStore((state) => state.isLoading);

    const [canProceed, setCanProceed] = useState(false);
    const saveHandlerRef = useRef<(() => Promise<void>) | null>(null);

    const setSaveHandler = (handler: (() => Promise<void>) | null) => {
        saveHandlerRef.current = handler;
    };

    const sections = ["Introduction", "Franchise", "Menu", "Locations", "Complete"];

    const sectionComps = [
        <IntroSection key="intro" setCanProceed={setCanProceed} />,
        <FranchiseInfoSection key="franchise" setCanProceed={setCanProceed} setSaveHandler={setSaveHandler} />,
        <MenuSection key="menu" setCanProceed={setCanProceed} setSaveHandler={setSaveHandler} />,
        <LocationSection key="locations" setCanProceed={setCanProceed} setSaveHandler={setSaveHandler} />,
        <CompleteSection key="complete" setCanProceed={setCanProceed} />,
    ];

    const page = sectionComps[currentStep];

    const handleNext = async () => {
        if (!canProceed) return;
        if (saveHandlerRef.current) {
            await saveHandlerRef.current();
            saveHandlerRef.current = null;
        }
        setCanProceed(false);
        OnboardingStore.getState().setCurrentStep(currentStep + 1);
    };

    const handlePrev = () => {
        if (currentStep === 0) return;
        saveHandlerRef.current = null;
        setCanProceed(false);
        OnboardingStore.getState().setCurrentStep(currentStep - 1);
    };

    const handleComplete = async () => {
        await OnboardingStore.getState().completeOnboarding();
    };

    return (
        <div className="p-8">

            <div className="flex gap-4 w-[80%] m-auto pb-10">
                {sections.map((cur,index) => (
                    <div
                        key={index}
                        className="flex-1"
                    >
                        <p className={"text-center text-xl text-fontColor font-semibold " + (index <= currentStep?"":"opacity-75")}>{cur}</p>
                        <div className={"h-4 rounded-full " + (index <= currentStep?"bg-zirple-200 shadow-md":"bg-secondaryBg")}></div>
                    </div>
                ))}
            </div>

            {page}

            <div className="flex w-[80%] m-auto justify-end gap-2 pt-10">
                <button
                    onClick={handlePrev}
                    className={" bg-fontColor p-2 px-8 rounded-xl flex items-center " + (currentStep == 0?"opacity-25":"")}
                >
                    <Image alt="left icon" src="/left.svg" width={100} height={100} className="w-6"/>
                    <p className="text-white text-xl">Prev</p>
                </button>
                
                {currentStep != sections.length-1?
                <button
                    onClick={handleNext}
                    className={" bg-zirple-200 p-2 px-8 rounded-xl flex items-center " + (canProceed && !isLoading?"":"opacity-25")}
                    disabled={!canProceed || isLoading}
                >
                    <p className="text-white text-xl">{isLoading ? "Saving..." : "Next"}</p>
                    <Image alt="right icon" src="/right.svg" width={100} height={100} className="w-6"/>
                </button>
                
                :

                <button
                    onClick={handleComplete}
                    className={"text-white text-xl bg-zirple-200 p-2 px-8 rounded-xl " + (isLoading ? "opacity-25" : "")}
                    disabled={isLoading}
                >{isLoading ? "Submitting..." : "Complete"}</button>

                }
            </div>
        </div>
    )
}
