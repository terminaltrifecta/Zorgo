"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Button, Input, Switch } from "@headlessui/react";
import {
	AuthStore,
	Location,
	Promotion,
	PromotionStore,
	useModalStore,
} from "@zorgo";
import { supabase } from "@zorgo/universal/utils/supabase";
import { twMerge } from "tailwind-merge";
import { Percent, Tag, Gift, Settings } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*                               Type Buttons                                 */
/* -------------------------------------------------------------------------- */

const PROMOTION_TYPES = [
	{ id: 1, label: "Percent Off", icon: Percent },
	{ id: 2, label: "Price Off", icon: Tag },
	{ id: 3, label: "Buy one Get one", icon: Gift },
	{ id: 4, label: "Custom", icon: Settings },
];

const DAYS = ["S", "M", "T", "W", "H", "F", "S"];

const INTERVAL_OPTIONS = [
	{ value: "daily", label: "Daily" },
	{ value: "weekly", label: "Weekly" },
	{ value: "monthly", label: "Monthly" },
]; //TODO: add more intervals

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

export function PromotionModal({ promotion }: { promotion: Promotion | null }) {
	const setConfig = useModalStore((state) => state.setConfig);
	const close = useModalStore((state) => state.close);
	const franchiseId = AuthStore((state) => state.franchiseId);
	const [locations, setLocations] = useState<Location[]>([]);

	const [workingPromotion, setWorkingPromotion] = useState<Promotion>(() => {
		if (promotion) return { ...promotion };
		return {
			id: 0,
			created_at: new Date().toISOString(),
			name: "",
			discount_value: 0,
			promotion_type_id: 1,
			is_automatic: true,
			discount_target_type: "all",
			is_active: true,
		};
	});

	// Schedule state
	const [restrictDates, setRestrictDates] = useState(
		!!(workingPromotion.start_date || workingPromotion.end_date)
	);
	const [selectedDays, setSelectedDays] = useState<boolean[]>(
		workingPromotion.schedule_details_json?.days || [
			false,
			true,
			true,
			true,
			true,
			true,
			false,
		]
	);
	const [interval, setInterval] = useState<string>(
		workingPromotion.schedule_details_json?.interval || "weekly"
	);
	const [startTime, setStartTime] = useState<string>(
		workingPromotion.schedule_details_json?.start_time || "12:00"
	);
	const [endTime, setEndTime] = useState<string>(
		workingPromotion.schedule_details_json?.end_time || "15:00"
	);

	// Location state
	const [allLocations, setAllLocations] = useState(
		!workingPromotion.location_id
	);
	const [selectedLocations, setSelectedLocations] = useState<number[]>([]);

	// Fetch locations by franchiseId
	useEffect(() => {
		if (!franchiseId) return;

		const fetchLocations = async () => {
			const { data, error } = await supabase
				.from("locations")
				.select("*")
				.eq("franchise_id", franchiseId);

			if (error) {
				console.error("Error fetching locations:", error);
				return;
			}

			setLocations(data as Location[]);
		};

		fetchLocations();
	}, [franchiseId]);

	const isValid = useMemo(() => {
		return (
			workingPromotion.name.length > 0 && workingPromotion.discount_value > 0
		);
	}, [workingPromotion.name, workingPromotion.discount_value]);

	const handleSave = useCallback(() => {
		const scheduleDetails = {
			days: selectedDays,
			interval,
			start_time: startTime,
			end_time: endTime,
		};

		const finalPromotion = {
			...workingPromotion,
			schedule_details_json: scheduleDetails,
			start_date: restrictDates ? workingPromotion.start_date : undefined,
			end_date: restrictDates ? workingPromotion.end_date : undefined,
			location_id: allLocations ? undefined : selectedLocations[0],
		};

		if (promotion) {
			PromotionStore.getState().updatePromotion(finalPromotion);
		} else {
			PromotionStore.getState().addPromotion(finalPromotion);
		}

		close();
	}, [
		workingPromotion,
		selectedDays,
		interval,
		startTime,
		endTime,
		restrictDates,
		allLocations,
		selectedLocations,
		promotion,
		close,
	]);

	useEffect(() => {
		setConfig({
			title: "Customize Your Promotion",
			description: "Set up the details of your promotion.",
			action: {
				label: "Save and Exit",
				onClick: handleSave,
				disabled: !isValid,
			},
			onDelete: promotion
				? () => {
						PromotionStore.getState().deletePromotion(promotion.id);
					}
				: undefined,
		});
	}, [isValid, handleSave, promotion, setConfig]);

	const toggleDay = (index: number) => {
		const newDays = [...selectedDays];
		newDays[index] = !newDays[index];
		setSelectedDays(newDays);
	};

	const toggleLocation = (locationId: number) => {
		if (selectedLocations.includes(locationId)) {
			setSelectedLocations(selectedLocations.filter((id) => id !== locationId));
		} else {
			setSelectedLocations([...selectedLocations, locationId]);
		}
	};

	return (
		<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
			{/* Basic Information */}
			<div className="flex flex-col gap-4">
				<div className="font-bold text-xl">Basic Information</div>

				<div className="grid gap-2">
					<div className="text-gray-600">Enter the name of the promotion.</div>
					<Input
						placeholder="Lunch Special"
						onChange={(e) =>
							setWorkingPromotion({ ...workingPromotion, name: e.target.value })
						}
						defaultValue={workingPromotion.name}
						type="text"
						className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
					/>
				</div>

				<div className="grid gap-2">
					<div className="text-gray-600">Select the type of promotion.</div>
					<div className="flex gap-2">
						{PROMOTION_TYPES.map((type) => {
							const Icon = type.icon;
							const isSelected = workingPromotion.promotion_type_id === type.id;
							return (
								<Button
									key={type.id}
									onClick={() =>
										setWorkingPromotion({
											...workingPromotion,
											promotion_type_id: type.id,
										})
									}
									className={twMerge(
										"flex flex-col items-center gap-2 p-4 rounded-xl transition flex-1",
										isSelected
											? "bg-zirple-200 text-white"
											: "bg-gray-100 hover:bg-gray-200"
									)}
								>
									<Icon className="w-5 h-5" />
									<span className="text-sm">{type.label}</span>
								</Button>
							);
						})}
					</div>
				</div>
			</div>

			{/* Pricing */}
			<div className="flex flex-col gap-4">
				<div className="font-bold text-xl">Pricing</div>

				<div className="grid gap-2">
					<div className="text-gray-600">
						What's the rule for this promotion?
					</div>
					<div className="flex items-center gap-2">
						<Input
							placeholder="15"
							onChange={(e) =>
								setWorkingPromotion({
									...workingPromotion,
									discount_value: parseFloat(e.target.value) || 0,
								})
							}
							defaultValue={workingPromotion.discount_value || ""}
							type="number"
							className="w-20 rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
						<span className="text-gray-600">
							{workingPromotion.promotion_type_id === 1 ? "% off" : "$ off"}
						</span>
					</div>
				</div>

				<div className="flex items-center gap-4">
					<Switch
						checked={!workingPromotion.is_automatic}
						onChange={(checked) =>
							setWorkingPromotion({
								...workingPromotion,
								is_automatic: !checked,
							})
						}
						className={twMerge(
							"relative inline-flex h-6 w-11 items-center rounded-full transition",
							!workingPromotion.is_automatic ? "bg-zirple-200" : "bg-gray-200"
						)}
					>
						<span
							className={twMerge(
								"inline-block h-4 w-4 rounded-full bg-white transition",
								!workingPromotion.is_automatic
									? "translate-x-6"
									: "translate-x-1"
							)}
						/>
					</Switch>
					<span className="text-gray-600">Code Required?</span>
				</div>

				{!workingPromotion.is_automatic && (
					<div className="grid gap-2">
						<div className="text-gray-600">Enter promo code</div>
						<Input
							placeholder="LUNCH15"
							onChange={(e) =>
								setWorkingPromotion({
									...workingPromotion,
									promo_code: e.target.value,
								})
							}
							defaultValue={workingPromotion.promo_code || ""}
							type="text"
							className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
					</div>
				)}

				<div className="grid gap-2">
					<div className="text-gray-600">
						What is the minimum purchase amount for this to apply?
					</div>
					<div className="flex items-center gap-2">
						<span className="text-gray-600">$</span>
						<Input
							placeholder="0.00"
							onChange={(e) =>
								setWorkingPromotion({
									...workingPromotion,
									min_purchase_amount:
										parseFloat(e.target.value) * 100 || undefined,
								})
							}
							defaultValue={
								workingPromotion.min_purchase_amount
									? (workingPromotion.min_purchase_amount / 100).toFixed(2)
									: ""
							}
							type="number"
							step="0.01"
							className="w-32 rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
					</div>
				</div>
			</div>

			{/* Scheduling */}
			<div className="flex flex-col gap-4">
				<div className="font-bold text-xl">Scheduling</div>

				<div className="flex items-center gap-4">
					<Switch
						checked={restrictDates}
						onChange={setRestrictDates}
						className={twMerge(
							"relative inline-flex h-6 w-11 items-center rounded-full transition",
							restrictDates ? "bg-zirple-200" : "bg-gray-200"
						)}
					>
						<span
							className={twMerge(
								"inline-block h-4 w-4 rounded-full bg-white transition",
								restrictDates ? "translate-x-6" : "translate-x-1"
							)}
						/>
					</Switch>
					<span className="text-gray-600">Restrict Start and End?</span>
				</div>

				{restrictDates && (
					<div className="grid gap-2">
						<div className="text-gray-600">Select the start and end day.</div>
						<div className="flex gap-4">
							<Input
								type="date"
								value={workingPromotion.start_date?.split("T")[0] || ""}
								onChange={(e) =>
									setWorkingPromotion({
										...workingPromotion,
										start_date: e.target.value,
									})
								}
								className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
							<Input
								type="date"
								value={workingPromotion.end_date?.split("T")[0] || ""}
								onChange={(e) =>
									setWorkingPromotion({
										...workingPromotion,
										end_date: e.target.value,
									})
								}
								className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
						</div>
					</div>
				)}

				<div className="grid gap-2">
					<div className="text-gray-600">
						What interval should this repeat in?
					</div>
					<select
						value={interval}
						onChange={(e) => setInterval(e.target.value)}
						className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
					>
						{INTERVAL_OPTIONS.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
				</div>

				<div className="grid gap-2">
					<div className="text-gray-600">What days should this apply?</div>
					<div className="flex gap-2">
						{DAYS.map((day, index) => (
							<Button
								key={index}
								onClick={() => toggleDay(index)}
								className={twMerge(
									"w-10 h-10 rounded-full transition font-bold",
									selectedDays[index]
										? "bg-zirple-200 text-white"
										: "bg-gray-100 hover:bg-gray-200"
								)}
							>
								{day}
							</Button>
						))}
					</div>
				</div>

				<div className="grid gap-2">
					<div className="text-gray-600">
						When during these days should it be active?
					</div>
					<div className="flex gap-4">
						<Input
							type="time"
							value={startTime}
							onChange={(e) => setStartTime(e.target.value)}
							className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
						<Input
							type="time"
							value={endTime}
							onChange={(e) => setEndTime(e.target.value)}
							className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
					</div>
				</div>
			</div>

			{/* Locations */}
			<div className="flex flex-col gap-4">
				<div className="font-bold text-xl">Locations</div>

				<div className="text-gray-600">Where is the promotion available?</div>

				<div className="flex items-center gap-4">
					<Switch
						checked={allLocations}
						onChange={(checked) => {
							setAllLocations(checked);
							if (checked) setSelectedLocations([]);
						}}
						className={twMerge(
							"relative inline-flex h-6 w-11 items-center rounded-full transition",
							allLocations ? "bg-zirple-200" : "bg-gray-200"
						)}
					>
						<span
							className={twMerge(
								"inline-block h-4 w-4 rounded-full bg-white transition",
								allLocations ? "translate-x-6" : "translate-x-1"
							)}
						/>
					</Switch>
					<span className="text-gray-600">All Locations</span>
				</div>

				{!allLocations && (
					<div className="flex flex-col gap-2">
						{locations.map((location) => (
							<label
								key={location.location_id}
								className="flex items-center gap-4 cursor-pointer"
							>
								<input
									type="checkbox"
									checked={selectedLocations.includes(location.location_id)}
									onChange={() => toggleLocation(location.location_id)}
									className="w-5 h-5 rounded border-2 border-gray-300 text-zirple-200 focus:ring-zirple-200"
								/>
								<span className="text-gray-600">{location.name}</span>
							</label>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
