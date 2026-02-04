"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import FileUpload from "@/components/ui/file-upload";
import { useRouter, usePathname } from "next/navigation";

export default function LocationSection({setCanProceed}:{setCanProceed:any}){

    const router = useRouter(); 


    // proceed conditions
    let done = true;
    setCanProceed(done);

    return (
        <div className="w-[80%] max-w-[750px] m-auto gap-8 flex flex-col mt-8">

            <p className="text-fontColor font-bold text-5xl">Your Locations</p>
            <p className="text-fontColor text-xl opacity-75">List the name, address, and phone number of every location in your franchise.</p>
            
            <HorBar/>

            
        </div>
    )
}