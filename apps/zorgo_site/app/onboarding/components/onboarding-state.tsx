"use client";
import React, { useState, useRef } from "react";
import { OnboardingStore } from "@zorgo";
import Image from "next/image";

import IntroSection from "./onbarding-sections/introduction";
import FranchiseInfoSection from "./onbarding-sections/franchise-info";
import MenuSection from "./onbarding-sections/menu";
import LocationSection from "./onbarding-sections/locations";
import CompleteSection from "./onbarding-sections/complete";

export default function OnboardingStatePage() {
    const currentStep = OnboardingStore((state) => state.currentStep);
    const isLoading = OnboardingStore((state) => state.isLoading);

    const [canProceed, setCanProceed] = useState(false);
    const saveHandlerRef = useRef<(() => Promise<void>) | null>(null);

    const setSaveHandler = (handler: (() => Promise<void>) | null) => {
        saveHandlerRef.current = handler;
    };

    const sections = [
        "Introduction",
        "Franchise",
        "Menu",
        "Locations",
        "Complete",
    ];

    const sectionComps = [
        <IntroSection key="intro" setCanProceed={setCanProceed} />,
        <FranchiseInfoSection
            key="franchise"
            setCanProceed={setCanProceed}
            setSaveHandler={setSaveHandler}
        />,
        <MenuSection
            key="menu"
            setCanProceed={setCanProceed}
            setSaveHandler={setSaveHandler}
        />,
        <LocationSection
            key="locations"
            setCanProceed={setCanProceed}
            setSaveHandler={setSaveHandler}
        />,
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
        <div className="mx-auto flex w-full min-h-screen max-w-6xl flex-col gap-6 px-4 py-6 text-white sm:px-6 lg:px-8">
            <section className="rounded-2xl border border-faintWhite bg-primaryBg p-5 sm:p-8">
                {page}
            </section>

            <div className="flex justify-end gap-3">
                <button
                    onClick={handlePrev}
                    disabled={currentStep === 0}
                    className={
                        "inline-flex items-center gap-2 rounded-xl border border-white/15 bg-lighterBg/40 px-5 py-2.5 text-sm font-medium text-white transition-colors " +
                        (currentStep === 0
                            ? "cursor-not-allowed opacity-35"
                            : "hover:bg-lighterBg/70")
                    }
                >
                    <Image
                        alt="left icon"
                        src="/left.svg"
                        width={100}
                        height={100}
                        className="w-4 opacity-80"
                    />
                    <p>Prev</p>
                </button>

                {currentStep !== sections.length - 1 ? (
                    <button
                        onClick={handleNext}
                        className={
                            "inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors " +
                            (canProceed && !isLoading
                                ? "bg-white text-primaryBg hover:opacity-90"
                                : "cursor-not-allowed bg-white/40 text-primaryBg/60")
                        }
                        disabled={!canProceed || isLoading}
                    >
                        <p>{isLoading ? "Saving..." : "Next"}</p>
                        <Image
                            alt="right icon"
                            src="/right.svg"
                            width={100}
                            height={100}
                            className="w-4 opacity-80 invert"
                        />
                    </button>
                ) : (
                    <button
                        onClick={handleComplete}
                        className={
                            "rounded-xl px-5 py-2.5 text-sm font-semibold text-primaryBg transition-colors " +
                            (isLoading
                                ? "cursor-not-allowed bg-white/40"
                                : "bg-white hover:opacity-90")
                        }
                        disabled={isLoading}
                    >
                        {isLoading ? "Submitting..." : "Complete"}
                    </button>
                )}
            </div>
        </div>
    );
}
