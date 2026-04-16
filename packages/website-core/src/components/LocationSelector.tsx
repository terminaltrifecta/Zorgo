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
import React, { type CSSProperties } from "react";
import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

/**
 * Tailwind class names per slot for `LocationSelector`.
 * Visual tokens (colors, borders, shadows) must be supplied by each app at the callsite.
 */
export type LocationSelectorClassNames = Partial<{
	root: string;
	triggerButton: string;
	icon: string;
	backdrop: string;
	panel: string;
	option: string;
	optionSelected: string;
	optionUnselected: string;
}>;

/** Optional inline styles per slot (merged shallowly after any component defaults). */
export type LocationSelectorStyles = Partial<{
	root: CSSProperties;
	triggerButton: CSSProperties;
	icon: CSSProperties;
	backdrop: CSSProperties;
	panel: CSSProperties;
	option: CSSProperties;
	optionSelected: CSSProperties;
	optionUnselected: CSSProperties;
}>;

export interface LocationSelectorProps {
	/** @deprecated Prefer `classNames.root` */
	className?: string;
	classNames?: LocationSelectorClassNames;
	styles?: LocationSelectorStyles;
}

const d = {
	root: "relative",
	triggerButton: "inline-flex items-center justify-center",
	icon: "ml-2 shrink-0",
	backdrop: "fixed inset-0 z-20",
	panel:
		"z-[9999] flex w-64 flex-col rounded-2xl p-2 shadow-lg [--anchor-gap:36px] transition data-[closed]:opacity-0 data-[enter]:duration-150 data-[leave]:duration-100",
	option:
		"my-0.5 w-full rounded-[0.8rem] px-3 py-2 text-left text-sm font-medium transition-colors",
} as const;

export function LocationSelector({
	className,
	classNames,
	styles,
}: LocationSelectorProps) {
	const { locations, selectedLocation, setSelectedLocation } = useLocation();

	return (
		<Popover
			className={cn(d.root, classNames?.root, className)}
			style={styles?.root}>
			{({ close }) => (
				<>
					<PopoverButton
						aria-label="Select location"
						className={cn(d.triggerButton, classNames?.triggerButton)}
						style={styles?.triggerButton}>
						<MapPin
							className={cn(d.icon, classNames?.icon)}
							style={styles?.icon}
							width={32}
							height={32}
							strokeWidth={2}
						/>
					</PopoverButton>

					<PopoverBackdrop
						className={cn(d.backdrop, classNames?.backdrop)}
						style={styles?.backdrop}
					/>

					<PopoverPanel
						transition
						anchor="bottom end"
						className={cn(d.panel, classNames?.panel)}
						style={styles?.panel}>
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
									className={cn(
										d.option,
										classNames?.option,
										isSelected
											? classNames?.optionSelected
											: classNames?.optionUnselected,
									)}
									style={
										isSelected
											? { ...styles?.option, ...styles?.optionSelected }
											: { ...styles?.option, ...styles?.optionUnselected }
									}>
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
