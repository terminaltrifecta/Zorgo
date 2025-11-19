import { MapPin } from "iconoir-react";
import React, { useState } from "react";
import "./locationSelector.css";
import { Location, LocationStore } from "@zorgo";

export default function LocationSelector() {
	const [open, setOpen] = useState(false);

	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation) || null;
	const setSelectedLocation = LocationStore(
		(state) => state.setSelectedLocation
	);

	return (
		<div>
			<div className={open ? "backdrop" : ""} onClick={() => setOpen(false)} />

			<div className={"locationButton"} onClick={() => setOpen(!open)}>
				<MapPin className="cart" width={32} height={32} strokeWidth={2} />
			</div>

			<div className={open ? "menuOptions open" : "menuOptions"}>
				{locations.map((location: Location, index: number) => {
					return (
						<div
							key={index}
							className={
								selectedLocation?.location_id == location.location_id
									? "selectedLocation"
									: "option"
							}
							onClick={() => {
								setSelectedLocation(location);
							}}
						>
							{location.name}
						</div>
					);
				})}
			</div>
		</div>
	);
}
