"use client";
import React, { useEffect } from "react";

interface Props {
    setCanProceed: (v: boolean) => void;
}

export default function IntroSection({ setCanProceed }: Props) {
    useEffect(() => {
        setCanProceed(true);
    }, [setCanProceed]);

    return (
        <div className="py-6 sm:py-10">
            <p className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                Welcome to Zorgo 👋
            </p>
            <p className="mt-4 max-w-3xl text-base text-white/70 sm:text-lg">
                Before we can start working together, there's some information
                we need to collect about your franchise. This shouldn't take
                more than 15 minutes of your time.
            </p>
            <p className="mt-6 text-sm text-white/55">
                Tip: each section autosaves when you press Next.
            </p>
        </div>
    );
}
