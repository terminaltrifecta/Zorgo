"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import { useRouter, usePathname } from "next/navigation";

export default function CompleteSection({setCanProceed}:{setCanProceed:any}){

    const router = useRouter(); 
    setCanProceed(false);   

    return (
        <div className="py-20">
            <p className="text-center text-7xl font-bold text-fontColor">All Done 🥳</p>
            <p className="text-center font-xl text-fontColor opacity-75 w-[80%] max-w-[600px] m-auto my-10">You've entered all the information we need! Feel free to go back and check you answers, then press complete when you're ready.</p>
        </div>
    )
}