"use client";

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { ArrowDown, NavArrowDown } from "iconoir-react";
import { useCart } from "../../hooks/useCart";
import React from "react";

const PICKUP_TIME_OPTIONS = [20, 30, 45] as const;

export function TimeSelector() {
	const { getOrder, setTimeRequested } = useCart();
	const order = getOrder();
	const time = order.time_requested;

	return (
		<div className="relative">
			<div className="text-sm text-slate-500 mb-1">Select a time</div>
			<Listbox value={time} onChange={setTimeRequested}>
				<ListboxButton className="flex justify-between items-center w-full cursor-pointer bg-white p-3 rounded-xl border border-slate-300 text-left focus:outline-none focus:ring-2 focus:ring-slate-400">
					<span>{time} minutes</span>
					<NavArrowDown
						className="data-[state=open]:rotate-180 transition-transform"
						width={24}
						height={24}
					/>
				</ListboxButton>
				<ListboxOptions
					anchor="bottom start"
					className="mt-2 lg:w-48 bg-white border border-slate-300 rounded-xl shadow-lg z-10 overflow-hidden"
				>
					{PICKUP_TIME_OPTIONS.map((option, i) => (
						<ListboxOption
							key={option}
							value={option}
							className="cursor-pointer p-3 hover:bg-slate-100 data-[focus]:bg-slate-100 data-[selected]:bg-slate-200 outline-none"
						>
							{i === 0 ? `ASAP: ${option} minutes` : `${option} minutes`}
						</ListboxOption>
					))}
				</ListboxOptions>
			</Listbox>
		</div>
	);
}
