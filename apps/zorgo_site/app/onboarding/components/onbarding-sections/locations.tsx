"use client"
import React, { useState, useEffect } from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import Image from 'next/image';
import { LocationStore } from "@zorgo";

interface Props {
    setCanProceed: (v: boolean) => void;
    setSaveHandler: (handler: (() => Promise<void>) | null) => void;
}

interface LocationDraft {
    name: string;
    address: string;
    phone: string;
}

export default function LocationSection({ setCanProceed, setSaveHandler }: Props){
    const franchiseId = LocationStore((state) => state.franchiseId);

    const [locations, setLocations] = useState<LocationDraft[]>([
        { name: "", address: "", phone: "" },
    ]);

    const addLocation = () => {
        setLocations([...locations, { name: "", address: "", phone: "" }]);
    }

    const removeLocation = (ind: number) => {
        const temp = [...locations];
        temp.splice(ind, 1);
        setLocations(temp);
    }

    const editLocation = (ind: number, data: LocationDraft) => {
        const temp = [...locations];
        temp[ind] = data;
        setLocations(temp);
    };

    // proceed conditions
    useEffect(() => {
        const done = locations.every(
            (loc) => loc.name !== "" && loc.address !== "" && loc.phone !== ""
        );
        setCanProceed(done);
    }, [locations, setCanProceed]);

    // register save handler
    useEffect(() => {
        setSaveHandler(async () => {
            if (!franchiseId) return;
            for (const loc of locations) {
                await LocationStore.getState().createLocation({
                    franchise_id: franchiseId,
                    name: loc.name,
                    address: loc.address,
                });
            }
        });
        return () => setSaveHandler(null);
    }, [locations, franchiseId, setSaveHandler]);

    return (
        <div className="mx-auto mt-2 flex w-full max-w-4xl flex-col gap-8">

            <div>
                <p className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                    Your locations
                </p>
                <p className="mt-2 text-base text-white/70 sm:text-lg">
                    Add every location you want available in the dashboard.
                </p>
            </div>
            
            <HorBar/>

            {locations.map((location, index) => 
                <React.Fragment key={index}>
                    <LocationForm
                        ind={index}
                        data={location}
                        removeLocation={removeLocation}
                        editLocation={editLocation}
                        canDelete={locations.length !== 1}
                    />
                    <HorBar/>
                </React.Fragment>
            )}

            <button
                onClick={addLocation}
                className="w-fit rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-primaryBg transition-opacity hover:opacity-90"
            >Add Location</button>

            
        </div>
    )
}

interface LocationFormProps {
    ind: number,
    data: LocationDraft,
    removeLocation: (ind: number) => void,
    editLocation: (ind: number, data: LocationDraft) => void,
    canDelete: boolean
}

const LocationForm = ({ ind, data, removeLocation, editLocation, canDelete }: LocationFormProps) => {
    const handleChange = (field: string, value: string) => {
        editLocation(ind, { ...data, [field]: value });
    };

    return (
        <div className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-lighterBg/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
                <p className="text-xl font-semibold text-white sm:text-2xl">Location #{ind+1}</p>
                <button
                    onClick={() => removeLocation(ind)}
                    className={"rounded-xl bg-red-500 p-2 text-white transition-colors " + (canDelete?"hover:bg-red-600":"pointer-events-none opacity-50")}
                >
                    <Image alt="trash icon" src="/trash.svg" width={100} height={100} className="w-8"/>
                </button>
            </div>
            <TextInput 
                value={data.name}
                onChange={(val: string) => handleChange("name", val)}
                name="Name" 
                placeholder="ex: Memorial Drive"
            />
            <TextInput
                value={data.address}
                onChange={(val: string) => handleChange("address", val)}
                name="Address"
                placeholder="Ex: 000 Street Name, City, State, Postal Code"
            />
            <TextInput
                value={data.phone}
                onChange={(val: string) => handleChange("phone", val)}
                name="Phone"
                placeholder="ex: (555) 555-5555"
            />
        </div>
    );
}
