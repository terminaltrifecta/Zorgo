"use client";

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { NavArrowDown } from "iconoir-react";
import React from "react";
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";
import { useCart } from "../../hooks/useCart";

const PICKUP_TIME_OPTIONS = [20, 30, 45] as const;

export function TimeSelector() {
	const t = useCheckoutToneStyles();
	const { getOrder, setTimeRequested } = useCart();
	const order = getOrder();
	const time = order.time_requested;

	return (
		<div className="relative">
			<div className={t.timeLabel}>Select a time</div>
			<Listbox value={time} onChange={setTimeRequested}>
				<ListboxButton className={t.timeButton}>
					<span>{time} minutes</span>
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
					{PICKUP_TIME_OPTIONS.map((option, i) => (
						<ListboxOption
							key={option}
							value={option}
							className={t.timeOption}
						>
							{i === 0 ? `ASAP: ${option} minutes` : `${option} minutes`}
						</ListboxOption>
					))}
				</ListboxOptions>
			</Listbox>
		</div>
	);
}
