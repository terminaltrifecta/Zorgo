"use client";

import { Popover, PopoverButton, PopoverPanel, PopoverBackdrop } from "@headlessui/react";
import { MapPin } from "iconoir-react";
import type { Location } from "@zorgo/universal/interfaces";
import { useLocation } from "../hooks/useLocation";
import React from "react";

export interface LocationSelectorProps {
	className?: string;
}

export function LocationSelector({ className }: LocationSelectorProps) {
	const { locations, selectedLocation, setSelectedLocation } = useLocation();

	return (
		<Popover className={`relative ${className || ""}`}>
			{({ close }) => (
				<>
					<PopoverButton
						className="ml-1.5 cursor-pointer rounded focus:outline-none focus:ring-2 focus:ring-slate-400 p-1"
						aria-label="Select location"
					>
						<MapPin
							className="text-black"
							width={32}
							height={32}
							strokeWidth={2}
						/>
					</PopoverButton>

					<PopoverBackdrop className="fixed inset-0 z-[9998] bg-transparent" />

					<PopoverPanel
						anchor="bottom end"
						className="[--anchor-gap:12px] z-[9999] w-64 flex flex-col rounded-2xl bg-white p-2 shadow-lg border border-slate-100"
					>
						{locations.map((location: Location) => {
							const isSelected =
								selectedLocation?.location_id === location.location_id;
							return (
								<button
									key={location.location_id}
									type="button"
									onClick={() => {
										setSelectedLocation(location);
										close();
									}}
									className={`w-full rounded-[0.8rem] px-3 py-2 my-0.5 text-left text-sm font-medium transition-colors ${
										isSelected
											? "bg-red-600 text-white"
											: "text-slate-700 hover:bg-slate-100 hover:text-black"
									}`}
								>
									{location.name}
								</button>
							);
						})}
					</PopoverPanel>
				</>
			)}
		</Popover>
	);
}
