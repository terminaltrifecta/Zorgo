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
    ];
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
            const franchise = LocationStore.getState().franchises.find(f => f.franchise_id === franchiseId);
            if (franchise) await LocationStore.getState().updateFranchise(franchise, { name: franchiseName });
            await FranchiseDesignStore.getState().updateDesign(franchiseId, {
                primary_color: primaryColor,
                accent_color: secondaryColor,
            });
        });
        return () => setSaveHandler(null);
    }, [franchiseName, primaryColor, secondaryColor, franchiseId, setSaveHandler]);

    return (
        <div className="mx-auto mt-2 flex w-full max-w-4xl flex-col gap-8">
            <div>
                <p className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                    Franchise info
                </p>
                <p className="mt-2 text-base text-white/70 sm:text-lg">
                    Tell us about your business and choose brand colors used in
                    your dashboard.
                </p>
            </div>
            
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
            <div className="rounded-2xl border border-white/10 bg-lighterBg/30 p-4 sm:p-5">
                <p className="mb-3 text-lg font-semibold text-white">Primary brand color</p>

                <div className="flex flex-wrap gap-2">
                    {colors.map((color, index) => 
                        <button 
                            key={index}
                            type="button"
                            className={"h-10 w-10 rounded-lg border-2 transition-colors " + (primaryColor == color ? "border-white shadow-sm" : "border-white/30 hover:border-white/70")}
                            style={{backgroundColor:color}}
                            onClick={() => setPrimaryColor(color)}
                        >
                        
                        </button>
                    )}

                    {/* custom picker */}
                    <div 
                        className={"h-10 w-10 rounded-lg border-2 " + (primaryColor == customPrimaryColor ? "border-white" : "border-white/30")} style={{ backgroundColor: customPrimaryColor}}
                        onClick={() => setPrimaryColor(customPrimaryColor)}
                    >
                        <input
                            className="h-10 w-10 cursor-pointer opacity-0"
                            type="color"
                            id="colorInput"
                            value={customPrimaryColor}
                            onChange={(event) => {setPrimaryColor(event.target.value);setCustomPrimaryColor(event.target.value)}}
                        />
                        <div className="pointer-events-none m-auto flex h-5 w-5 -translate-y-8 items-center justify-center rounded-full bg-black/70 opacity-75">
                            <Image alt="plus icon" src="/plus.png" width={100} height={100} className="w-4"/>
                        </div>

                    </div>

                </div>

            </div>


            {/* Secondary color select */}
            <div className="rounded-2xl border border-white/10 bg-lighterBg/30 p-4 sm:p-5">
                <p className="mb-3 text-lg font-semibold text-white">Accent color</p>

                <div className="flex flex-wrap gap-2">
                    {colors.map((color, index) => 
                        <button 
                            key={index}
                            type="button"
                            className={"h-10 w-10 rounded-lg border-2 transition-colors " + (secondaryColor == color ? "border-white shadow-sm" : "border-white/30 hover:border-white/70")}
                            style={{backgroundColor:color}}
                            onClick={() => setSecondaryColor(color)}
                        >
                        
                        </button>
                    )}

                    {/* custom picker */}
                    <div 
                        className={"h-10 w-10 rounded-lg border-2 " + (secondaryColor == customSecondaryColor ? "border-white" : "border-white/30")} style={{ backgroundColor: customSecondaryColor}}
                        onClick={() => setSecondaryColor(customSecondaryColor)}
                    >
                        <input
                            className="h-10 w-10 cursor-pointer opacity-0"
                            type="color"
                            id="colorInput"
                            value={customSecondaryColor}
                            onChange={(event) => {setSecondaryColor(event.target.value);setCustomSecondaryColor(event.target.value)}}
                        />
                        <div className="pointer-events-none m-auto flex h-5 w-5 -translate-y-8 items-center justify-center rounded-full bg-black/70 opacity-75">
                            <Image alt="plus icon" src="/plus.png" width={100} height={100} className="w-4"/>
                        </div>

                    </div>

                </div>

            </div>

            
        </div>
    )
}
