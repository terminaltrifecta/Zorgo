"use client"
import React from "react";
import { AuthStore } from "@zorgo";

import GuestStatePage from "./components/guest-state";
import WaitStatePage from "./components/wait-state";
import OnboardingStatePage from "./components/onboarding-state";

export default function OnboardingPage() {
    const franchiseStatus = AuthStore((state) => state.franchiseStatus);
    const loading = AuthStore((state) => state.loading);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <p className="text-fontColor text-xl opacity-75">Loading...</p>
            </div>
        );
    }

    if (franchiseStatus === "requested_access" || franchiseStatus === "pending_approval") {
        return <WaitStatePage />;
    }

    if (franchiseStatus === "action_required") {
        return <OnboardingStatePage />;
    }

    // default: guest
    return <GuestStatePage />;
}
