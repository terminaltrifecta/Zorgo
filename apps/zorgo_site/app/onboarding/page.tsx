"use client"
import React, { useState } from "react";
import Hero from "../Hero";
import ProductPage from "@/components/ui/product-page"
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { useRouter, usePathname } from "next/navigation";

export default function page() {
    const router = useRouter();
    
    
    /* onboarding states: 
    0 - first time guest
    1 - waiting for approval
    2 - full onboarding */

    const [onboardingState, setOnboardingState] = useState(0);

    const [franchsieName, setFranchiseName] = useState("");
    const [description, setDescription] = useState("");
    const [locations, setLocations] = useState(1);
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [warning,setWarning] = useState(false);
    
    if (onboardingState == 0){ // first time signing into zorgo
        

        const submit = () => {
            if ([franchsieName, description, email, phone].includes("")){
                setWarning(true);
                return;
            }

            // insert submit logic here, we'll just go to the next state for now
            setOnboardingState(1);
            
        }

        return (
            <div>
                <div className="w-[80%] max-w-[750px] m-auto gap-4 flex flex-col mt-8">
                    <p className="text-fontColor font-bold text-5xl">Let’s Get in Touch</p>
                    <p className="text-fontColor text-xl opacity-75">You need to be aproved before you can unlock the dashboard. Fill out the form and we'll get back to you.</p>
                    
                    <HorBar/>


                    <TextInput 
                        value={franchsieName}
                        onChange={setFranchiseName}
                        name="Franchise name" 
                        placeholder="ex: Shiloh's Shake Shack"
                    />

                    <TextInput 
                        value={description}
                        onChange={setDescription}
                        name="Description" 
                        placeholder="Ex: A saloon-style, old-fashioned restaurant for burgers, shakes, and other tasty items."
                        multi
                    />


                    <div>
                        <p className="text-xl text-fontColor opacity-75 font-semibold mb-3">Number of locations</p>
                        <input
                            className="bg-secondaryBg outline-none p-2 px-4 text-fontColor text-xl rounded-xl"
                            value={locations}
                            type="number"
                            onChange={(event) => setLocations(Number(event.target.value))}
                        />
                    </div>

                    <TextInput 
                        value={email}
                        onChange={setEmail}
                        name="Email" 
                        placeholder="Ex: example@restaurant.com"
                    />

                    <TextInput 
                        value={phone}
                        onChange={setPhone}
                        name="Phone number" 
                        placeholder="Ex: 1234567890"
                    />

                    <div className="my-16">
                        {warning && (<p className="text-center text-[rgb(255,67,67)] text-lg font-semibold mb-2">Fill out all fields before sending</p>)}
                        <button
                            className="bg-zirple-200 p-4 rounded-2xl shadow-md w-full"
                            onClick={submit}
                        >
                            <p className="text-xl text-white font-semibold">Send information</p>
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if (onboardingState == 1){
        console.log("bru")
        return (
            <div className="py-20">
                <p className="text-center text-7xl font-bold text-fontColor">Hang in there 🎁</p>
                <p className="text-center font-xl text-fontColor opacity-75 w-[80%] max-w-[600px] m-auto my-10">Don’t worry, we received your information. Once it’s processed, one of our representatives will get back to you as soon as possible.</p>
                
                <button
                    className="bg-zirple-200 p-4 px-8 m-auto rounded-2xl block shadow-md"
                    onClick={() => router.push("/")}
                >
                    <p className="text-xl font-semibold text-white">Go Back to Home</p>
                </button>
            </div>
        )
    }
}
