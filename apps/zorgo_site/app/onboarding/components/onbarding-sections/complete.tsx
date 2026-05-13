"use client"
import React, { useEffect } from "react";

export default function CompleteSection({setCanProceed}:{setCanProceed:(v: boolean) => void}){
    useEffect(() => {
        setCanProceed(false);
    }, [setCanProceed]);

    return (
        <div className="py-6 sm:py-10">
            <p className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                All done 🥳
            </p>
            <p className="mt-4 max-w-3xl text-base text-white/70 sm:text-lg">
                You&apos;ve entered everything we need. Review your details with
                Previous if needed, then submit when you&apos;re ready.
            </p>
        </div>
    )
}
