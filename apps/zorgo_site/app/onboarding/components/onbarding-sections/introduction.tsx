"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { useRouter, usePathname } from "next/navigation";

export default function IntroSection({setCanProceed}:{setCanProceed:any}){

    const router = useRouter(); 
    setCanProceed(true);   

    return (
        <div className="py-20">
            <p className="text-center text-7xl font-bold text-fontColor">Welcome to Zorgo 👋</p>
            <p className="text-center font-xl text-fontColor opacity-75 w-[80%] max-w-[600px] m-auto my-10">Before we can start working together, there’s some information we need to collect about your franchise. This shouldn’t take more than 15 minutes of your time.</p>
        </div>
    )
}