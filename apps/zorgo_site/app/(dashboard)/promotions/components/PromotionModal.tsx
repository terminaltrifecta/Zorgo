"use client";

import { useMemo, useState, useEffect, useRef } from "react";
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
import ModalBase from "@/components/ModalBase";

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

const frequencyOptions = ["daily", "weekly"];

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

export function PromotionModal({ promotionId }: { promotionId?: number }) {
	const promotions = PromotionStore((state) => state.promotions);

	const goBack = useModalStore((state) => state.goBack);
	const setWorkingData = useModalStore((state) => state.setWorkingData);

	const franchiseId = useLocationStore((state) => state.franchiseId);
	const locations = useLocationStore((state) => state.locations);

	// Subscribe to workingData from store
	const workingPromotion = useModalStore(
		(state) => state.stack[state.stack.length - 1]?.workingData
	) as Promotion | undefined;

	// Lookup original from store
	const originalPromotion = promotions.find((p) => p.id === promotionId);

	const [restrictDates, setRestrictDates] = useState<boolean>(false);

	// Load locations
	useEffect(() => {
		if (franchiseId) {
			useLocationStore.getState().setFranchiseId(franchiseId);
			useLocationStore.getState().fetchLocations();
		}
	}, [franchiseId]);

	// Initialize workingData once if empty
	useEffect(() => {
		if (workingPromotion) return;
		// Wait for franchiseId if we are creating a new promotion
		if (!originalPromotion && !franchiseId) return;

		const promotion = originalPromotion ?? createDefaultPromotion(franchiseId);
		setWorkingData(promotion);
	}, [workingPromotion, originalPromotion, franchiseId, setWorkingData]);

	// Initialize restrictDates based on loaded promotion dates
	useEffect(() => {
		if (!workingPromotion) return;
		setRestrictDates(
			Boolean(workingPromotion.start_date || workingPromotion.end_date)
		);
	}, [workingPromotion]);

	// Guard while initializing
	if (!workingPromotion) return null;

	// Derived values
	const isValid =
		workingPromotion.name.length > 0 && workingPromotion.discount_value > 0;

	// Handlers
	const handleLocationChange = (locationId: number) => {
		setWorkingData({
			...workingPromotion,
			location_id: locationId,
			franchise_id: franchiseId, // Always include franchise_id
		});
	};

	const handleDayClick = (index: number) => {
		setWorkingData({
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
	};

	const handleSave = () => {
		if (originalPromotion) {
			PromotionStore.getState().updatePromotion(workingPromotion);
		} else {
			PromotionStore.getState().addPromotion(workingPromotion);
		}
		goBack();
	};

	const handleDelete = originalPromotion
		? () => PromotionStore.getState().deletePromotion(originalPromotion.id!)
		: undefined;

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
								setWorkingData({ ...workingPromotion, name: e.target.value })
							}
							value={workingPromotion.name}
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
											setWorkingData({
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
									setWorkingData({
										...workingPromotion,
										discount_value: parseFloat(e.target.value) || 0,
									})
								}
								value={workingPromotion.discount_value || ""}
								type="number"
								className="w-20 rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
							<span className="text-gray-600">
								{workingPromotion.promotion_type_id === 1 ? "% off" : "$ off"}
							</span>
						</div>
					</div>

					{/* temporarily disabled */}
					{/* <div className="grid gap-2">
						<div className="text-gray-600">What does this apply to?</div>
						<Listbox
							value={workingPromotion.discount_target_type}
							onChange={(value) =>
								setWorkingData({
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
					</div> */}

					<div className="grid gap-2">
						<div className="text-gray-600">Minimum Purchase Amount ($)</div>
						<div className="flex items-center gap-2">
							<Input
								placeholder="0.00"
								onChange={(e) =>
									setWorkingData({
										...workingPromotion,
										min_purchase_amount:
											parseFloat(e.target.value) * 100 || undefined,
									})
								}
								value={
									workingPromotion.min_purchase_amount
										? workingPromotion.min_purchase_amount / 100
										: ""
								}
								type="number"
								className="w-32 rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
						</div>
					</div>
				</div>

				<div className="flex flex-col gap-4">
					<div className="font-bold text-xl">Restrictions</div>

					<div className="flex gap-4">
						<Switch
							checked={!workingPromotion.is_automatic}
							onChange={(checked) =>
								setWorkingData({
									...workingPromotion,
									is_automatic: !checked,
									promo_code: checked ? workingPromotion.promo_code : undefined,
								})
							}
							className={twMerge(
								"relative inline-flex h-6 w-11 items-center rounded-full transition",
								!workingPromotion.is_automatic ? "bg-zirple-200" : "bg-gray-200"
							)}
						/>
						<div className="text-gray-600">Code Required?</div>
					</div>

					{!workingPromotion.is_automatic && (
						<div className="grid gap-2">
							<div className="text-gray-600">Enter promo code</div>
							<Input
								placeholder="LUNCH15"
								onChange={(e) =>
									setWorkingData({
										...workingPromotion,
										promo_code: e.target.value,
									})
								}
								value={workingPromotion.promo_code || ""}
								type="text"
								className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
							/>
						</div>
					)}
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
										workingPromotion.start_date
											? formatDate(
												new Date(workingPromotion.start_date),
												"yyyy-MM-dd"
											)
											: ""
									}
									onChange={(e) =>
										setWorkingData({
											...workingPromotion,
											start_date: e.target.valueAsDate ?? undefined,
										})
									}
									className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
								/>
								<Input
									type="date"
									value={
										workingPromotion.end_date
											? formatDate(
												new Date(workingPromotion.end_date),
												"yyyy-MM-dd"
											)
											: ""
									}
									onChange={(e) =>
										setWorkingData({
											...workingPromotion,
											end_date: e.target.valueAsDate ?? undefined,
										})
									}
									className="rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
								/>
							</div>
						</div>
					)}

					<div className="grid gap-2">
						<div className="text-gray-600">
							What frequency should this apply?
						</div>

						<Listbox
							value={workingPromotion.schedule_details_json.interval}
							onChange={(value) =>
								setWorkingData({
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
									) ?? "Daily"}
								</div>
								<ChevronDown className="w-4 h-4 text-gray-400" />
							</ListboxButton>
							<ListboxOptions className="mt-1 w-full rounded-lg border-2 bg-white shadow-lg focus:outline-none z-[100]">
								{frequencyOptions.map((option, i) => (
									<ListboxOption
										key={option}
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

					<div className="grid gap-2">
						<div className="text-gray-600">
							When during these days should it be active?
						</div>
						<div className="flex gap-4">
							<Input
								type="time"
								value={workingPromotion.schedule_details_json.start_time || ""}
								onChange={(e) =>
									setWorkingData({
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
								value={workingPromotion.schedule_details_json.end_time || ""}
								onChange={(e) =>
									setWorkingData({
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

					<div className="flex items-center gap-4">
						            <Switch
						              checked={!workingPromotion.location_id}
						              onChange={(checked) =>
						                setWorkingData({
						                  ...workingPromotion,
						                  location_id: checked ? undefined : locations[0]?.location_id,
						                  franchise_id: franchiseId, // Always include franchise_id
						                })
						              }
						              className={twMerge(								"relative inline-flex h-6 w-11 items-center rounded-full transition",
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

function createDefaultPromotion(franchiseId?: number): Promotion {
	return {
		name: "",
		discount_target_type: null,
		discount_value: 0,
		promotion_type_id: 1,
		schedule_details_json: {
			interval: "daily",
		},
		is_automatic: true,
		is_active: true,
		franchise_id: franchiseId,
		location_id: undefined,
		promo_code: undefined,
		start_date: undefined,
		end_date: undefined,
		min_purchase_amount: undefined,
		max_purchase_amount: undefined,
	};
}
