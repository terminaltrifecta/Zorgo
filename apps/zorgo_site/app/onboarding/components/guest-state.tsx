"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { OnboardingStore } from "@zorgo";

export default function GuestStatePage(){
    const [franchiseName, setFranchiseName] = useState("");
    const [locations, setLocations] = useState(1);
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [warning, setWarning] = useState(false);
    const isLoading = OnboardingStore((state) => state.isLoading);
    const error = OnboardingStore((state) => state.error);
    
    const submit = async () => {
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
        <div>
            <div className="w-[80%] max-w-[750px] m-auto gap-4 flex flex-col mt-8">
                <p className="text-fontColor font-bold text-5xl">Let’s Get in Touch</p>
                <p className="text-fontColor text-xl opacity-75">You need to be aproved before you can unlock the dashboard. Fill out the form and we'll get back to you.</p>
                
                <HorBar/>


                <TextInput 
                    value={franchiseName}
                    onChange={setFranchiseName}
                    name="Franchise name" 
                    placeholder="ex: Shiloh's Shake Shack"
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
                    {error && (<p className="text-center text-[rgb(255,67,67)] text-lg font-semibold mb-2">{error}</p>)}
                    <button
                        className={"bg-zirple-200 p-4 rounded-2xl shadow-md w-full " + (isLoading ? "opacity-50" : "")}
                        onClick={submit}
                        disabled={isLoading}
                    >
                        <p className="text-xl text-white font-semibold">{isLoading ? "Sending..." : "Send information"}</p>
                    </button>
                </div>
            </div>
        </div>
    )
}
