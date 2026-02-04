"use client"
import React, { useState } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import FileUpload from "@/components/ui/file-upload";
import { useRouter, usePathname } from "next/navigation";

export default function MenuSection({setCanProceed}:{setCanProceed:any}){

    const router = useRouter(); 

    const [modifications, setModifications] = useState("");
    const [menuFile, setMenuFile] = useState(null);

    // proceed conditions
    let done = true;
    if (menuFile == null || modifications == "") done = false;
    setCanProceed(done);

    return (
        <div className="w-[80%] max-w-[750px] m-auto gap-8 flex flex-col mt-8">

            <p className="text-fontColor font-bold text-5xl">Your Menu</p>
            <p className="text-fontColor text-xl opacity-75">Let’s get a better idea of the type of food you serve.</p>
            
            <HorBar/>

            <FileUpload
                name="Upload your menu (image or PDF please)" 
                setFile={setMenuFile}
                fileType="image/*, .pdf"
            />


            <TextInput 
                value={modifications}
                onChange={setModifications}
                name="Describe any modifications that aren’t visible on the menu so that our agents can get your menu right." 
                placeholder="A Ex: Any entree can be served with a side of fries, potato skins, or chicken nuggets for +$1.00-style, old-fashioned restaurant for burgers, shakes, and other tasty items."
                multi
            />
        </div>
    )
}