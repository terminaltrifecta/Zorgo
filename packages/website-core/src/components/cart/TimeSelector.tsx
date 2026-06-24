"use client";

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { NavArrowDown } from "iconoir-react";
import React from "react";
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";

export function TimeSelector() {
	const t = useCheckoutToneStyles();

	return (
		<div className="relative">
			<div className={t.timeLabel}>Select a time</div>
			<Listbox value="asap">
				<ListboxButton className={t.timeButton}>
					<span>ASAP: ~20 minutes</span>
					<NavArrowDown
						className="data-[state=open]:rotate-180 transition-transform"
						width={24}
						height={24}
					/>
				</ListboxButton>
				<ListboxOptions
					anchor="bottom start"
					className={t.timeOptions}
				>
					<ListboxOption
						value="asap"
						className={t.timeOption}
					>
						ASAP: ~20 minutes
					</ListboxOption>
				</ListboxOptions>
			</Listbox>
		</div>
	);
}
