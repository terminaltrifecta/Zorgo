"use client";

import {
	Popover,
	PopoverButton,
	PopoverPanel,
	PopoverBackdrop,
} from "@headlessui/react";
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
					<PopoverButton aria-label="Select location">
						<MapPin
							className="ml-2 text-black"
							width={32}
							height={32}
							strokeWidth={2}
						/>
					</PopoverButton>

					<PopoverBackdrop className="fixed inset-0 z-20 bg-black/25" />

					<PopoverPanel
						transition
						anchor="bottom end"
						className="[--anchor-gap:36px] z-[9999] w-64 flex flex-col rounded-2xl bg-[#fff6eb] p-2 shadow-lg border border-slate-100">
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
											: "text-slate-700 hover:bg-white hover:text-black"
									}`}>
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
