"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import {
	Button,
	Input,
	Switch,
	Listbox,
	ListboxButton,
	ListboxOption,
	ListboxOptions,
} from "@headlessui/react";
import {
	AuthStore,
	Promotion,
	PromotionStore,
	useLocationStore,
	useModalStore,
} from "@zorgo";
import { twMerge } from "tailwind-merge";
import { ChevronDown, Percent, Tag } from "lucide-react";
import { formatDate } from "date-fns";
import ModalBase from "@/components/modalBase";

/* -------------------------------------------------------------------------- */
/*                               Type Buttons                                 */
/* -------------------------------------------------------------------------- */

const promotionTypes = [
	{ id: 1, label: "Percent Off", icon: Percent },
	{ id: 2, label: "Price Off", icon: Tag },
];

const days = ["S", "M", "T", "W", "H", "F", "S"];

const discountTargetOptions = [
	{ value: null, label: "All Items" },
	{ value: "category", label: "Category" },
	{ value: "item", label: "Item" },
	{ value: "item_variant", label: "Variant" },
];

const frequencyOptions = ["daily", "weekly", "monthly"];

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

export function PromotionModal({ promotion }: { promotion: Promotion | null }) {
	const goBack = useModalStore((state) => state.goBack);

	const franchiseId = AuthStore((state) => state.franchiseId);
	const locations = useLocationStore((state) => state.locations);

	// makes sure the locations are available
	useEffect(() => {
		franchiseId && useLocationStore.getState().setFranchiseId(franchiseId);
		useLocationStore.getState().getLocations();

		console.log("franchiseId", franchiseId);
		console.log("locations", locations);
		setWorkingPromotion({ ...workingPromotion, franchise_id: franchiseId });
	}, [franchiseId]);

	const [workingPromotion, setWorkingPromotion] = useState<Promotion>(() => {
		if (promotion) return { ...promotion };
		return {
			name: "",
			discount_target_type: null, // applies to everything by default
			discount_value: 0,
			promotion_type_id: 1, // percent off by default
			schedule_details_json: {
				// daily & all day by default
				interval: "daily",
			},
			is_automatic: true,
			is_active: true,

			franchise_id: franchiseId,
			location_id: undefined, // all locations by default
			promo_code: undefined, // no promo code by default

			start_date: undefined, // no start date by default
			end_date: undefined, // no end date by default

			min_purchase_amount: undefined, // no minimum purchase amount by default
			max_purchase_amount: undefined, // no maximum purchase amount by default
		};
	});

	const [restrictDates, setRestrictDates] = useState<boolean>(false);

	const isValid = useMemo(() => {
		return (
			workingPromotion.name.length > 0 && workingPromotion.discount_value > 0
		);
	}, [workingPromotion.name, workingPromotion.discount_value]);

	const handleSave = useCallback(() => {
		if (promotion) {
			PromotionStore.getState().updatePromotion(workingPromotion);
		} else {
			PromotionStore.getState().addPromotion(workingPromotion);
		}

		goBack();
	}, [workingPromotion, promotion, goBack]);

	const handleDelete = promotion
		? () => {
				PromotionStore.getState().deletePromotion(promotion.id!);
			}
		: undefined;

	function handleLocationChange(locationId: number) {
		setWorkingPromotion({
			...workingPromotion,
			location_id: locationId,
		});
	}

	function handleDayClick(index: number) {
		setWorkingPromotion({
			...workingPromotion,
			schedule_details_json: {
				...workingPromotion.schedule_details_json,
				days: workingPromotion.schedule_details_json.days?.includes(index)
					? workingPromotion.schedule_details_json.days?.filter(
							(id) => id !== index
						)
					: [...(workingPromotion.schedule_details_json.days || []), index],
			},
		});
	}

	return (
		<ModalBase
			title="Customize Your Promotion"
			description="Set up the details of your promotion."
			saveLabel="Save and Exit"
			onSave={handleSave}
			saveDisabled={!isValid}
			onDelete={handleDelete}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
				{/* Basic Information */}
				<div className="flex flex-col gap-4">
					<div className="font-bold text-xl">Basic Information</div>

					<div className="grid gap-2">
						<div className="text-gray-600">
							Enter the name of the promotion.
						</div>
						<Input
							placeholder="Lunch Special"
							onChange={(e) =>
								setWorkingPromotion({
									...workingPromotion,
									name: e.target.value,
								})
							}
							defaultValue={workingPromotion.name}
							type="text"
							className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
					</div>

					<div className="grid gap-2">
						<div className="text-gray-600">Select the type of promotion.</div>
						<div className="flex gap-2">
							{promotionTypes.map((type) => {
								const Icon = type.icon;
								const isSelected =
									workingPromotion.promotion_type_id === type.id;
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
											"flex items-center gap-2 p-4 rounded-xl transition flex-1",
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
							What are the details for this promotion's discount?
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

					<div className="flex gap-4">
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
						/>
						<div className="text-gray-600">Code Required?</div>
					</div>

					{/* only render if code is required */}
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
						<div className="text-gray-600">What does this apply to?</div>
						<Listbox
							value={workingPromotion.discount_target_type}
							onChange={(value) =>
								setWorkingPromotion({
									...workingPromotion,
									discount_target_type: value,
								})
							}
						>
							<ListboxButton className="w-full flex items-center justify-between rounded-lg border-2 bg-white p-4 focus:outline-zirple-300">
								<div>
									{discountTargetOptions.find(
										(opt) => opt.value === workingPromotion.discount_target_type
									)?.label ?? "All Items"}
								</div>
								<ChevronDown className="w-4 h-4 text-gray-400" />
							</ListboxButton>
							<ListboxOptions className="mt-1 w-full rounded-lg border-2 bg-white shadow-lg focus:outline-none z-[100]">
								{discountTargetOptions.map((option, i) => (
									<ListboxOption
										key={option.value ?? "all"}
										value={option.value}
										className={twMerge(
											"cursor-pointer p-4 hover:bg-zirple-100 hover:text-white data-[selected]:bg-zirple-200 data-[selected]:text-white transition",
											i === 0
												? "rounded-t-lg"
												: i === discountTargetOptions.length - 1
													? "rounded-b-lg"
													: ""
										)}
									>
										{option.label}
									</ListboxOption>
								))}
							</ListboxOptions>
						</Listbox>
					</div>

					<div className="grid gap-2">
						<div className="text-gray-600">Minimum Purchase Amount ($)</div>
						<div className="flex items-center gap-2">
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
								min={0}
								step="0.50"
								className="w-32 rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
						</div>
					</div>
				</div>

				{/* Scheduling */}
				<div className="flex flex-col gap-4">
					<div className="font-bold text-xl">Scheduling</div>

					<div className="flex gap-4">
						<Switch
							checked={restrictDates}
							onChange={setRestrictDates}
							className={twMerge(
								"relative inline-flex h-6 w-11 items-center rounded-full transition",
								restrictDates ? "bg-zirple-200" : "bg-gray-200"
							)}
						/>
						<div className="text-gray-600">Restrict Start and End?</div>
					</div>

					{restrictDates && (
						<div className="grid gap-2">
							<div className="text-gray-600">Select the start and end day.</div>
							<div className="flex gap-4">
								<Input
									type="date"
									value={
										workingPromotion.start_date &&
										formatDate(workingPromotion.start_date, "yyyy-MM-dd")
									}
									onChange={(e) =>
										setWorkingPromotion({
											...workingPromotion,
											start_date: new Date(e.target.value),
										})
									}
									className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
								/>
								<Input
									type="date"
									value={
										workingPromotion.end_date &&
										formatDate(workingPromotion.end_date, "yyyy-MM-dd")
									}
									onChange={(e) =>
										setWorkingPromotion({
											...workingPromotion,
											end_date: new Date(e.target.value),
										})
									}
									className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
								/>
							</div>
						</div>
					)}

					{/* renders a dropdown to choose between daily, weekly, and monthly */}
					<div className="grid gap-2">
						<div className="text-gray-600">
							What frequency should this apply?
						</div>

						<Listbox
							value={workingPromotion.schedule_details_json.interval}
							onChange={(value) =>
								setWorkingPromotion({
									...workingPromotion,
									schedule_details_json: {
										...workingPromotion.schedule_details_json,
										interval: value,
									},
								})
							}
						>
							<ListboxButton className="w-full flex items-center justify-between rounded-lg border-2 bg-white p-4 focus:outline-zirple-300">
								<div>
									{frequencyOptions.find(
										(opt) =>
											opt === workingPromotion.schedule_details_json.interval
									) ?? "All Items"}
								</div>
								<ChevronDown className="w-4 h-4 text-gray-400" />
							</ListboxButton>
							<ListboxOptions className="mt-1 w-full rounded-lg border-2 bg-white shadow-lg focus:outline-none z-[100]">
								{frequencyOptions.map((option, i) => (
									<ListboxOption
										key={option ?? "all"}
										value={option}
										className={twMerge(
											"cursor-pointer p-4 hover:bg-zirple-100 hover:text-white data-[selected]:bg-zirple-200 data-[selected]:text-white transition",
											i === 0
												? "rounded-t-lg"
												: i === frequencyOptions.length - 1
													? "rounded-b-lg"
													: ""
										)}
									>
										{option}
									</ListboxOption>
								))}
							</ListboxOptions>
						</Listbox>
					</div>

					{/* if weekly is selected, render a dropdown to choose the days of the week */}
					{workingPromotion.schedule_details_json.interval === "weekly" && (
						<div className="grid gap-2">
							<div className="text-gray-600">What days should this apply?</div>
							<div className="flex gap-2">
								{days.map((day, index) => (
									<Button
										key={index}
										className={twMerge(
											"w-10 h-10 rounded-full transition font-bold bg-gray-100 hover:bg-gray-200",
											workingPromotion.schedule_details_json.days?.includes(
												index
											)
												? "bg-zirple-200 hover:bg-zirple-300 text-white"
												: ""
										)}
										onClick={() => handleDayClick(index)}
									>
										{day}
									</Button>
								))}
							</div>
						</div>
					)}

					{/* start time and end time */}
					<div className="grid gap-2">
						<div className="text-gray-600">
							When during these days should it be active?
						</div>
						<div className="flex gap-4">
							<Input
								type="time"
								defaultValue={workingPromotion.schedule_details_json.start_time}
								onChange={(e) =>
									setWorkingPromotion({
										...workingPromotion,
										schedule_details_json: {
											...workingPromotion.schedule_details_json,
											start_time: e.target.value,
										},
									})
								}
								className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
							<Input
								type="time"
								defaultValue={workingPromotion.schedule_details_json.end_time}
								onChange={(e) =>
									setWorkingPromotion({
										...workingPromotion,
										schedule_details_json: {
											...workingPromotion.schedule_details_json,
											end_time: e.target.value,
										},
									})
								}
								className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
						</div>
					</div>
				</div>

				{/* Locations */}
				<div className="flex flex-col gap-4">
					<div className="font-bold text-xl">Locations</div>

					<div className="text-gray-600">Where is the promotion available?</div>

					{/* if all locations is NOT selected, render a dropdown to choose the locations */}
					<div className="flex items-center gap-4">
						<Switch
							checked={!workingPromotion.location_id}
							onChange={(checked) => {
								console.log("checked", locations);
								setWorkingPromotion({
									...workingPromotion,
									location_id: checked ? undefined : locations[0]?.location_id!,
								});
							}}
							className={twMerge(
								"relative inline-flex h-6 w-11 items-center rounded-full transition",
								!workingPromotion.location_id ? "bg-zirple-200" : "bg-gray-200"
							)}
						/>
						<span className="text-gray-600">All Locations</span>
					</div>

					{workingPromotion.location_id && (
						<div className="grid gap-2">
							<div className="text-gray-600">Select the locations.</div>
							{locations.map((location) => (
								<label
									key={location.location_id}
									className="flex items-center gap-4 cursor-pointer"
								>
									<Switch
										checked={
											workingPromotion.location_id === location.location_id
										}
										onChange={() => handleLocationChange(location.location_id)}
										className={twMerge(
											"relative inline-flex h-6 w-11 items-center rounded-full transition",
											workingPromotion.location_id === location.location_id
												? "bg-zirple-200"
												: "bg-gray-200"
										)}
									/>
									<span className="text-gray-600">{location.name}</span>
								</label>
							))}
						</div>
					)}
				</div>
			</div>
		</ModalBase>
	);
}
