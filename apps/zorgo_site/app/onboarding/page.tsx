"use client"
import React, { useState } from "react";
import Hero from "../Hero";
import ProductPage from "@/components/ui/product-page"
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { useRouter, usePathname } from "next/navigation";

import GuestStatePage from "./components/guest-state";
import WaitStatePage from "./components/wait-state";
import OnboardingStatePage from "./components/onboarding-state";

export default function page() {
    const router = useRouter();
    
    
    /* onboarding states: 
    0 - first time guest
    1 - waiting for approval
    2 - full onboarding */

    const [onboardingState, setOnboardingState] = useState(0);
    
    if (onboardingState == 0){
        return (
            <>
                <GuestStatePage/>
                <button className="m-2 p-2 bg-secondaryBg" onClick={() => setOnboardingState(1)}>Waiting State</button>
                <button className="m-2 p-2 bg-secondaryBg" onClick={() => setOnboardingState(2)}>Onboarding State</button>
            </>
        )
    }

    else if(onboardingState == 1){
        return (
            <>
                <WaitStatePage/>
                <button className="m-2 p-2 bg-secondaryBg" onClick={() => setOnboardingState(0)}>Guest State</button>
                <button className="m-2 p-2 bg-secondaryBg" onClick={() => setOnboardingState(2)}>Onboarding State</button>
            </>
        )
    }

    else if(onboardingState == 2){
        return (
            <>
                <OnboardingStatePage/>
                <button className="m-2 p-2 bg-secondaryBg" onClick={() => setOnboardingState(0)}>Guest State</button>
                <button className="m-2 p-2 bg-secondaryBg" onClick={() => setOnboardingState(1)}>Waiting State</button>
            </>
        )
    }
        
}
