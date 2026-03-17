"use client"
import React, { useState, useEffect } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import FileUpload from "@/components/ui/file-upload";
import Image from 'next/image';
import { LocationStore, FranchiseDesignStore } from "@zorgo";

interface Props {
    setCanProceed: (v: boolean) => void;
    setSaveHandler: (handler: (() => Promise<void>) | null) => void;
}

export default function FranchiseInfoSection({ setCanProceed, setSaveHandler }: Props){
    const franchiseId = LocationStore((state) => state.franchiseId);

    const [franchiseName, setFranchiseName] = useState("");
    const [description, setDescription] = useState("");
    const [logoFile, setLogoFile] = useState<File | null>(null);

    const colors = [
        "#FF4343",
        "#FFB143",
        "#FFE043",
        "#43FF9D",
        "#439DFF",
        "#9D43FF",
        "#4B4B64"
    ]
    const [customPrimaryColor, setCustomPrimaryColor] = useState("#EBEBEB");
    const [primaryColor, setPrimaryColor] = useState(colors[0]);

    const [customSecondaryColor, setCustomSecondaryColor] = useState("#EBEBEB");
    const [secondaryColor, setSecondaryColor] = useState(colors[0]);

    // proceed conditions
    useEffect(() => {
        const done = franchiseName !== "" && description !== "" && logoFile !== null;
        setCanProceed(done);
    }, [franchiseName, description, logoFile, setCanProceed]);

    // register save handler
    useEffect(() => {
        setSaveHandler(async () => {
            if (!franchiseId) return;
            await LocationStore.getState().updateFranchise(franchiseId, { name: franchiseName });
            await FranchiseDesignStore.getState().updateDesign(franchiseId, {
                primary_color: primaryColor,
                accent_color: secondaryColor,
            });
        });
        return () => setSaveHandler(null);
    }, [franchiseName, primaryColor, secondaryColor, franchiseId, setSaveHandler]);

    return (
        <div className="w-[80%] max-w-[750px] m-auto gap-8 flex flex-col mt-8">
            <p className="text-fontColor font-bold text-5xl">Franchise Info</p>
            <p className="text-fontColor text-xl opacity-75">Tell us a little bit more about your business and your branding.</p>
            
            <HorBar/>

            <TextInput 
                value={franchiseName}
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

            <FileUpload
                name="Logo" 
                setFile={setLogoFile}
                fileType="image/*"
            />

            {/* Primary color select */}
            <div>
                <p className="text-xl text-fontColor opacity-75 font-semibold my-3">Primary Branding Color</p>

                <div className="flex">
                    {colors.map((color, index) => 
                        <button 
                            key={index}
                            className={"w-12 h-12 rounded-2xl border-4 " + (primaryColor == color ? "border-fontColor shadow-md" : "border-white")}
                            style={{backgroundColor:color}}
                            onClick={() => setPrimaryColor(color)}
                        >
                        
                        </button>
                    )}

                    {/* custom picker */}
                    <div 
                        className={"w-12 h-12 rounded-2xl border-4 " + (primaryColor == customPrimaryColor ? "border-fontColor" : "border-white")} style={{ backgroundColor: customPrimaryColor}}
                        onClick={() => setPrimaryColor(customPrimaryColor)}
                    >
                        <input
                            className="opacity-0 w-12 h-12"
                            type="color"
                            id="colorInput"
                            value={customPrimaryColor}
                            onChange={(event) => {setPrimaryColor(event.target.value);setCustomPrimaryColor(event.target.value)}}
                        />
                        <div className="opacity-75 w-6 h-6 m-auto flex justify-center items-center translate-y-[-42px] pointer-events-none bg-black rounded-full">
                            <Image alt="plus icon" src="/plus.png" width={100} height={100} className="w-4"/>
                        </div>

                    </div>

                </div>

            </div>


            {/* Secondary color select */}
            <div>
                <p className="text-xl text-fontColor opacity-75 font-semibold my-3">Secondary Branding Color</p>

                <div className="flex">
                    {colors.map((color, index) => 
                        <button 
                            key={index}
                            className={"w-12 h-12 rounded-2xl border-4 " + (secondaryColor == color ? "border-fontColor" : "border-white")}
                            style={{backgroundColor:color}}
                            onClick={() => setSecondaryColor(color)}
                        >
                        
                        </button>
                    )}

                    {/* custom picker */}
                    <div 
                        className={"w-12 h-12 rounded-2xl border-4 " + (secondaryColor == customSecondaryColor ? "border-fontColor" : "border-white")} style={{ backgroundColor: customSecondaryColor}}
                        onClick={() => setSecondaryColor(customSecondaryColor)}
                    >
                        <input
                            className="opacity-0 w-12 h-12"
                            type="color"
                            id="colorInput"
                            value={customSecondaryColor}
                            onChange={(event) => {setSecondaryColor(event.target.value);setCustomSecondaryColor(event.target.value)}}
                        />
                        <div className="opacity-75 w-6 h-6 m-auto flex justify-center items-center translate-y-[-42px] pointer-events-none bg-black rounded-full">
                            <Image alt="plus icon" src="/plus.png" width={100} height={100} className="w-4"/>
                        </div>

                    </div>

                </div>

            </div>

            
        </div>
    )
}
