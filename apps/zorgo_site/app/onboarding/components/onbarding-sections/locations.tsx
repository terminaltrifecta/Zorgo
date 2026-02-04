"use client"
import React, { useState, useEffect} from "react";
import HorBar from "@/components/ui/hor-bar";
import TextInput from "@/components/ui/text-input";
import FileUpload from "@/components/ui/file-upload";
import { useRouter, usePathname } from "next/navigation";
import Image from 'next/image';

export default function LocationSection({setCanProceed}:{setCanProceed:any}){

    const router = useRouter(); 


    

    const [locations,setLocations] = useState([{"name":"", "address":"", "phone":""}]);

    const addLocation = () => {
        let temp = [...locations];
        temp.push({"name":"", "address":"", "phone":""});
        setLocations(temp);
    }

    const removeLocation = (ind:number) => {
        let temp = [...locations];
        temp.splice(ind, 1);
        setLocations(temp);
    }

    const editLocation = (ind:number, data:any) => {
        let temp = [...locations];
        temp[ind] = data;
        setLocations(temp);
    }

    // proceed conditions
    let done = true;
    for(let i of locations){
        if([i["name"],i["address"],i["phone"]].includes("")){
            done = false;
            break;
        }
    }
    setCanProceed(done);

    return (
        <div className="w-[80%] max-w-[750px] m-auto gap-8 flex flex-col mt-8">

            <p className="text-fontColor font-bold text-5xl">Your Locations</p>
            <p className="text-fontColor text-xl opacity-75">List the name, address, and phone number of every location in your franchise.</p>
            
            <HorBar/>

            {locations.map((location,index) => 
                <>
                    <LocationForm
                        key={index}
                        ind={index}
                        data={location}
                        removeLocation={removeLocation}
                        editLocation={editLocation}
                        canDelete={locations.length != 1}
                    />
                <HorBar/>
                </>
            )}

            <button
                onClick={addLocation}
                className="text-white text-xl bg-fontColor p-4 px-8 w-fit shadow-md rounded-2xl"
            >Add Location</button>

            
        </div>
    )
}

interface LocationFormProps {
    ind:number,
    data:any,
    removeLocation: (ind:number) => void,
    editLocation: (ind:number, data:any) => void,
    canDelete: boolean
}

const LocationForm = ({ind, data, removeLocation, editLocation, canDelete}:LocationFormProps) => {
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
                onChange={val => handleChange("name", val)}
                name="Name" 
                placeholder="ex: Memorial Drive"
            />
            <TextInput
                value={data.address}
                onChange={val => handleChange("address", val)}
                name="Address"
                placeholder="Ex: 000 Street Name, City, State, Postal Code"
            />
            <TextInput
                value={data.phone}
                onChange={val => handleChange("phone", val)}
                name="Phone"
                placeholder="ex: (555) 555-5555"
            />
        </div>
    );
}