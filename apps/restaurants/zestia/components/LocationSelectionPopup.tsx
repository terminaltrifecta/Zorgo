"use client";
import { Location } from "@zorgo/universal/interfaces";

export default function LocationSelectionPopup({ locations, onSelect }: {
    locations: Location[];
    onSelect: (location: Location) => void;
}) {
    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">

            <div className="
            flex flex-col
            bg-white
            w-[90vw] md:w-[400px]
             
             rounded-lg
             overflow-clip 
              ">
                <div className="flex p-8 justify-center bg-zestiaRed-500">
                    <h2 className="text-white">Which Location?</h2>
                </div>

                <div className="flex flex-col gap-2 flex-1 p-2
                ">
                    {locations.map((l: Location) => (
                        <button
                            key={l.location_id}
                            type="button"
                            onClick={() => onSelect(l)}
                            className="
                            group bg-zestiaRed-500/10 flex-1 text-center py-4
                            hover:bg-zestiaRed-500 active:bg-zestiaRed-500
                            transition-all duration-300 cursor-pointer rounded-lg"
                        >
                            <h2
                                className="
                                text-[1.5rem] text-zestiaRed-500
                                group-hover:text-white group-active:text-white
                                transition-colors duration-300"
                            >
                                {l.name}
                            </h2>
                        </button>
                    ))}
                </div>

            </div>
        </div>


    )
}
