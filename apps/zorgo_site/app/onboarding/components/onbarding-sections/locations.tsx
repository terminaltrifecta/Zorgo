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

export default function LocationSection({ setCanProceed, setSaveHandler }: Props){
    const franchiseId = LocationStore((state) => state.franchiseId);

    const [locations, setLocations] = useState([{ name: "", address: "", phone: "" }]);

    const addLocation = () => {
        setLocations([...locations, { name: "", address: "", phone: "" }]);
    }

    const removeLocation = (ind: number) => {
        const temp = [...locations];
        temp.splice(ind, 1);
        setLocations(temp);
    }

    const editLocation = (ind: number, data: any) => {
        const temp = [...locations];
        temp[ind] = data;
        setLocations(temp);
    }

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
                await LocationStore.getState().createLocation(franchiseId, {
                    name: loc.name,
                    address: loc.address,
                });
            }
        });
        return () => setSaveHandler(null);
    }, [locations, franchiseId, setSaveHandler]);

    return (
        <div className="w-[80%] max-w-[750px] m-auto gap-8 flex flex-col mt-8">

            <p className="text-fontColor font-bold text-5xl">Your Locations</p>
            <p className="text-fontColor text-xl opacity-75">List the name, address, and phone number of every location in your franchise.</p>
            
            <HorBar/>

            {locations.map((location, index) => 
                <React.Fragment key={index}>
                    <LocationForm
                        ind={index}
                        data={location}
                        removeLocation={removeLocation}
                        editLocation={editLocation}
                        canDelete={locations.length != 1}
                    />
                    <HorBar/>
                </React.Fragment>
            )}

            <button
                onClick={addLocation}
                className="text-white text-xl bg-fontColor p-4 px-8 w-fit shadow-md rounded-2xl"
            >Add Location</button>

            
        </div>
    )
}

interface LocationFormProps {
    ind: number,
    data: any,
    removeLocation: (ind: number) => void,
    editLocation: (ind: number, data: any) => void,
    canDelete: boolean
}

const LocationForm = ({ ind, data, removeLocation, editLocation, canDelete }: LocationFormProps) => {
    const handleChange = (field: string, value: string) => {
        editLocation(ind, { ...data, [field]: value });
    };

    return (
        <div className="flex flex-col gap-8">
            <div className="flex justify-between">
                <p className="text-3xl text-fontColor font-semibold">Location #{ind+1}</p>
                <button
                    onClick={() => removeLocation(ind)}
                    className={"bg-[#FF4343] text-xl text-white p-1 rounded-xl " + (canDelete?"":"opacity-50 pointer-events-none")}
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
