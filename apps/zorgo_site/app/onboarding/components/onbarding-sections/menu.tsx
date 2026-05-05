"use client"
import React, { useState, useEffect } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import FileUpload from "@/components/ui/file-upload";
import { MenuStore, LocationStore } from "@zorgo";

interface Props {
    setCanProceed: (v: boolean) => void;
    setSaveHandler: (handler: (() => Promise<void>) | null) => void;
}

export default function MenuSection({ setCanProceed, setSaveHandler }: Props){
    const franchiseId = LocationStore((state) => state.franchiseId);

    const [modifications, setModifications] = useState("");
    const [menuFile, setMenuFile] = useState<File | null>(null);

    // proceed conditions
    useEffect(() => {
        setCanProceed(menuFile !== null);
    }, [menuFile, setCanProceed]);

    // register save handler
    useEffect(() => {
        setSaveHandler(async () => {
            if (!menuFile || !franchiseId) return;
            await MenuStore.getState().uploadMenuImage(menuFile, franchiseId);
        });
        return () => setSaveHandler(null);
    }, [menuFile, franchiseId, setSaveHandler]);

    return (
        <div className="mx-auto mt-2 flex w-full max-w-4xl flex-col gap-8">

            <div>
                <p className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                    Your menu
                </p>
                <p className="mt-2 text-base text-white/70 sm:text-lg">
                    Upload your menu so we can understand your items and pricing.
                </p>
            </div>
            
            <HorBar/>

            <FileUpload
                name="Upload your menu (image or PDF please)" 
                setFile={setMenuFile}
                fileType="image/*, .pdf"
            />

            <div className="rounded-xl border border-white/10 bg-lighterBg/30 p-4 text-sm text-white/60">
                Include one clear file with current pricing. You can add notes below for special rules.
            </div>

            <TextInput 
                value={modifications}
                onChange={setModifications}
                name="Describe any modifications that aren't visible on the menu so that our agents can get your menu right." 
                placeholder="Ex: Any entree can be served with a side of fries, potato skins, or chicken nuggets for +$1.00-style, old-fashioned restaurant for burgers, shakes, and other tasty items."
                multi
            />
        </div>
    )
}
