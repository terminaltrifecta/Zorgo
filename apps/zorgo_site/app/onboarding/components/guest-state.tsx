"use client"
import React, { useId, useState } from "react";
import { OnboardingStore } from "@zorgo";

export default function GuestStatePage(){
    const franchiseNameId = useId();
    const locationsId = useId();
    const emailId = useId();
    const phoneId = useId();

    const [franchiseName, setFranchiseName] = useState("");
    const [locations, setLocations] = useState(1);
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [warning, setWarning] = useState(false);
    const isLoading = OnboardingStore((state) => state.isLoading);
    const error = OnboardingStore((state) => state.error);
    
    const submit = async () => {
        setWarning(false);
        if ([franchiseName, email, phone].includes("") || locations < 1){
            setWarning(true);
            return;
        }

        await OnboardingStore.getState().submitRequest({
            franchise_name: franchiseName,
            number_of_locations: locations,
            phone,
            email,
        });
    }

    return (
        <div className="min-h-[calc(100vh-4.2rem)] px-4 py-12 sm:py-16">
            <div className="mx-auto w-full max-w-2xl">
                <div className="rounded-2xl border border-faintWhite bg-primaryBg/80 p-6 shadow-lg sm:p-10">
                    <div className="flex flex-col gap-3">
                        <p
                            className="text-4xl font-semibold tracking-tight sm:text-5xl"
                            style={{ textShadow: "0 0 100px rgba(255,255,255,0.35)" }}
                        >
                            Let’s get in touch
                        </p>
                        <p className="text-base text-white/60 sm:text-lg">
                            You’ll need approval before you can unlock the dashboard.
                            Fill out this form and we’ll get back to you.
                        </p>
                    </div>

                    <div className="my-8 h-px w-full bg-faintWhite" />

                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <label
                                htmlFor={franchiseNameId}
                                className="text-sm font-medium text-white/60"
                            >
                                Franchise name
                            </label>
                            <input
                                id={franchiseNameId}
                                type="text"
                                value={franchiseName}
                                onChange={(e) => setFranchiseName(e.target.value)}
                                placeholder="Ex: Shiloh's Shake Shack"
                                className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                                autoComplete="organization"
                            />
                        </div>

                        <div className="grid gap-2">
                            <label
                                htmlFor={locationsId}
                                className="text-sm font-medium text-white/60"
                            >
                                Number of locations
                            </label>
                            <input
                                id={locationsId}
                                className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                                value={locations}
                                type="number"
                                min={1}
                                onChange={(event) =>
                                    setLocations(Number(event.target.value))
                                }
                            />
                        </div>

                        <div className="grid gap-2">
                            <label
                                htmlFor={emailId}
                                className="text-sm font-medium text-white/60"
                            >
                                Email
                            </label>
                            <input
                                id={emailId}
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Ex: example@restaurant.com"
                                className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                                autoComplete="email"
                            />
                        </div>

                        <div className="grid gap-2">
                            <label
                                htmlFor={phoneId}
                                className="text-sm font-medium text-white/60"
                            >
                                Phone number
                            </label>
                            <input
                                id={phoneId}
                                type="tel"
                                inputMode="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="Ex: (123) 456-7890"
                                className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                                autoComplete="tel"
                            />
                        </div>
                    </div>

                    <div className="mt-10">
                        {warning && (
                            <p className="text-center text-red-400 text-sm font-semibold mb-3">
                                Fill out all fields before sending.
                            </p>
                        )}
                        {error && (
                            <p className="text-center text-red-400 text-sm font-semibold mb-3">
                                {error}
                            </p>
                        )}
                        <button
                            type="button"
                            className={[
                                "w-full justify-center rounded-full px-6 py-3 font-semibold shadow-lg transition-all",
                                isLoading
                                    ? "bg-white/20 text-white/50 cursor-not-allowed"
                                    : "bg-white text-primaryBg hover:opacity-90 hover:translate-y-[-1px]",
                            ].join(" ")}
                            onClick={submit}
                            disabled={isLoading}
                        >
                            {isLoading ? "Sending..." : "Send information"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}
