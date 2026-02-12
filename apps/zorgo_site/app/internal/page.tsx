"use client"
import React from "react";
import Hero from "../Hero";
import Image from "next/image";

import HorBar from "@/components/ui/hor-bar";


export default function page() {
    // dummy data, to be replaced
    const messages = [
        {
            "severity":1,
            "device":"Kiosk",
            "desc":"Error description blah blah",
            "timestamp":Date.now() - 90000000,
            "locations": ["Franchise Name Location Name","Franchise Name Location Name","Franchise Name Location Name"]
        },

        {
            "severity":1,
            "device":"Point of Sale",
            "desc":"Error description blah blah",
            "timestamp":Date.now() - 95000000,
            "locations": ["Franchise Name Location Name","Franchise Name Location Name","Franchise Name Location Name"]
        },

        {
            "severity":2,
            "device":"Kiosk",
            "desc":"Error description blah blah",
            "timestamp":Date.now(),
            "locations": ["Franchise Name Location Name","Franchise Name Location Name","Franchise Name Location Name"]
        }
    ]

    
    // severity levels for the past 60 days
    const severities = {
        "Point of Sale":[],
        "Kiosk":[],
        "Kitchen Display":[],
        "Zorgo Tech Site":[]
    };
    
    for(let i in severities){
        for(let j = 0; j < 61; j++) severities[i].push(0);
    }


    // go through each message and group them by day using their timestamps
    const messageByDay = {};
    const sortedDates: Array<[number, string]> = [];
    for(let i of messages){

        const d = new Date(i["timestamp"]);
        const day = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()];
        const month = ["January","February","March","April","May","June","July","August","September","October","November","December"][d.getMonth()];
        const key =  `${day} ${month} ${d.getDate()}, ${d.getFullYear()}`
        
        
   
        const daysAgo = parseInt("" + (Date.now() - i["timestamp"])/86400000);
        if(daysAgo > 60) continue;
        severities[i["device"]][daysAgo] = Math.max(severities[i["device"]][daysAgo], i["severity"]);



        // add to dict
        if(key in messageByDay == false){
            messageByDay[key] = [];
            sortedDates.push([-i["timestamp"],key]);
        }
        messageByDay[key].push(i);

    }
    console.log("Before", sortedDates);
    sortedDates.sort((a, b) => a[0] - b[0]);
    console.log("After", sortedDates);





    return (
        <div className="w-[80%] max-w-[750px] m-auto">

            {/* System status */}
            <p className="text-4xl text-fontColor font-semibold">System Status</p>
            <p className="text-xl text-fontColor opacity-75 mb-5">See how well our products are holding up. Click on a node to jump to the messages of that day.</p>

            {Object.keys(severities).map((device, ind) => 
                <>
                    <HorBar/>
                    <DeviceStatus name={device} severities={severities[device]}/>
                </>
            )}

            <div className="h-20"></div>

            {/* Error messages */}

            <p className="text-4xl text-fontColor font-semibold">Error Messages</p>
            <p className="text-xl text-fontColor opacity-75 mb-5">Any errors from the past 60 days, across all products, will show up here.</p>

            {sortedDates.map((cur,ind) => 
                <>
                    <HorBar/>
                    <div key={ind} id={cur[1]}>

                        <p className="text-xl text-fontColor opacity-75 mb-5">{cur[1]}</p>
                        <div className="flex flex-col gap-4">
                            {messageByDay[cur[1]].map((message) => 
                                <Message data={message}/>
                            )}
                        </div>

                    </div>
                </>
            )}

            <div className="h-20"></div>

            
        </div>
    );
}

const DeviceStatus = ({name, severities}:{name:string, severities:number[]}) => {

    const goodIcon = (
        <div className={"h-8 w-8 rounded-md flex justify-center itmes-center bg-[#43FF9D]"}>
            <Image
                src="/check.svg"
                alt="check icon"
                width={300}
                height={300}
                className="w-6"
            />
        </div>
    );
    
    const warningIcon = (
        <div className={"h-8 w-8 rounded-md flex justify-center itmes-center " + (severities[0] == 1 ? "bg-[#FFE043]":"bg-[#FF4343]")}>
            <Image
                src="/warning.svg"
                alt="warning icon"
                width={300}
                height={300}
                className="w-6"
            />
        </div>
    );

    const jumpToDay = ({daysAgo} : {daysAgo:number}) => {
        const timestamp = Date.now() - daysAgo * 86400000;
        const d = new Date(timestamp);
        const day = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()];
        const month = ["January","February","March","April","May","June","July","August","September","October","November","December"][d.getMonth()];
        const key =  `${day} ${month} ${d.getDate()}, ${d.getFullYear()}`;

        const element = document.getElementById(key);
        element?.scrollIntoView();
    }

    return (
        <div className="flex flex-col gap-4 my-7">


            <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                    {severities[0] == 0?goodIcon:warningIcon}
                    <p className="text-fontColor opacity-75 text-xl">{name}</p>
                </div>
                <p className="text-xl text-fontColor opacity-75">99.67% uptime</p>
            </div>

            <div className="flex gap-1 flex-row-reverse">
                {severities.map((level,ind) =>
                    <button
                        className={"flex-1 h-10 rounded-sm bg-[" + (["#43FF9D", "#FFE043", "#FF4343"][level]) + "]"}
                        onClick={() => jumpToDay({daysAgo:ind})}
                    ></button>
                )}
            </div>

            <div className="flex justify-between items-center">
                <p className="text-fontColor opacity-50 text-xl">60 days ago</p>
                <p className="text-fontColor opacity-50 text-xl">Today</p>
            </div>

        </div>
    );
}

const Message = ({ data }: { data: any }) => {

    const date = new Date(data["timestamp"]);
    let hours = date.getHours()
    const minutes = ("0" + date.getMinutes()).slice(-2);

    let suffix = "AM";
    if(hours >= 12){
        suffix = "PM";
        if(hours > 12) hours -= 12;
    }


    return (
        <div>

            <div className="flex items-center gap-3">
                <div className={"h-8 w-8 rounded-md flex justify-center itmes-center " + (data["severity"] == 1 ? "bg-[#FFE043]":"bg-[#FF4343]")}>
                    <Image
                        src="/warning.svg"
                        alt="warning icon"
                        width={300}
                        height={300}
                        className="w-6"
                    />
                </div>
                <p className="text-xl font-semibold text-fontColor">{data["device"]} : "{data["desc"]}"</p>
            </div>

            <button
                className=" text-fontColor opacity-75"
            >
                {hours}:{minutes} {suffix} • See locations
            </button>

        </div>
    )
}