"use client";

import { useState, useEffect, useMemo } from "react";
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
    MenuStore,
    Platforms,
} from "@zorgo";
import { twMerge } from "tailwind-merge";
import { ChevronDown, Percent, Tag, Calendar, Clock, X } from "lucide-react";
import { formatDate } from "date-fns";
import ModalBase from "@/components/ModalBase";

/* -------------------------------------------------------------------------- */
/*                               Type Buttons                                 */
/* -------------------------------------------------------------------------- */

const promotionTypes = [
    { id: 1, label: "Percent Off", icon: Percent },
    { id: 2, label: "Price Off", icon: Tag },
];

const platformOptions = [
    { value: null, label: "All Platforms" },
    { value: [Platforms.Website], label: "Website Only" },
    { value: [Platforms.Kiosk], label: "Kiosk Only" },
    { value: [Platforms.Pos], label: "POS Only" },
    { value: [Platforms.Website, Platforms.Kiosk], label: "Online Only (Web + Kiosk)" },
];

const days = ["S", "M", "T", "W", "R", "F", "S"];

const discountTargetOptions = [
    { value: null, label: "All Items" },
    { value: "category", label: "Categories" },
    { value: "item", label: "Items" },
];

const frequencyOptions = ["daily", "weekly"];

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

export function PromotionModal({ promotionId }: { promotionId?: number }) {
    const promotions = PromotionStore((state) => state.promotions);
    const menuItems = MenuStore((state) => state.items);
    const categories = MenuStore((state) => state.categories);

    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);

    const franchiseId = useLocationStore((state) => state.franchiseId);
    const locations = useLocationStore((state) => state.locations);

    // Subscribe to workingData from store
    const workingPromotion = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Promotion | undefined;

    // Lookup original from store
    const originalPromotion = promotions.find((p) => p.id === promotionId);

    const [restrictDates, setRestrictDates] = useState<boolean>(false);

    // Target options for multi-select
    const targetOptions = useMemo(() => {
        if (!workingPromotion?.discount_target_type) return [];
        if (workingPromotion.discount_target_type === "category") {
            return categories.map(c => ({ id: c.category_id, name: c.name }));
        }
        if (workingPromotion.discount_target_type === "item") {
            return menuItems.map(i => ({ id: i.base_item_id, name: i.name }));
        }
        return [];
    }, [workingPromotion?.discount_target_type, categories, menuItems]);

    // Initialize workingData once if empty
    useEffect(() => {
        if (workingPromotion) return;
        // Wait for franchiseId if we are creating a new promotion
        if (!originalPromotion && !franchiseId) return;

        const promotion =
            originalPromotion ?? createDefaultPromotion(franchiseId);
        setWorkingData(promotion);
    }, [workingPromotion, originalPromotion, franchiseId, setWorkingData]);

    // Initialize restrictDates based on loaded promotion dates
    useEffect(() => {
        if (!workingPromotion) return;
        setRestrictDates(
            Boolean(workingPromotion.start_date || workingPromotion.end_date),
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

    const handleTargetIdToggle = (id: number) => {
        const currentIds = workingPromotion.discount_target_ids || [];
        const newIds = currentIds.includes(id)
            ? currentIds.filter(i => i !== id)
            : [...currentIds, id];
        
        setWorkingData({
            ...workingPromotion,
            discount_target_ids: newIds,
        });
    };

    const handleDayClick = (index: number) => {
        setWorkingData({
            ...workingPromotion,
            schedule_details_json: {
                ...workingPromotion.schedule_details_json,
                days: workingPromotion.schedule_details_json.days?.includes(
                    index,
                )
                    ? workingPromotion.schedule_details_json.days?.filter(
                          (id) => id !== index,
                      )
                    : [
                          ...(workingPromotion.schedule_details_json.days ||
                              []),
                          index,
                      ],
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
                        <div className="text-white/60">
                            Enter the name of the promotion.
                        </div>
                        <Input
                            placeholder="Lunch Special"
                            onChange={(e) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    name: e.target.value,
                                })
                            }
                            value={workingPromotion.name}
                            type="text"
                            className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        />
                    </div>

                    <div className="grid gap-2">
                        <div className="text-white/60">
                            Enter a description for the promotion.
                        </div>
                        <Input
                            placeholder="Get 10% off all tacos every Tuesday!"
                            onChange={(e) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    description: e.target.value,
                                })
                            }
                            value={workingPromotion.description || ""}
                            type="text"
                            className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        />
                    </div>

                    <div className="grid gap-2">
                        <div className="text-white/60">
                            Select the type of promotion.
                        </div>
                        <div className="flex gap-2">
                            {promotionTypes.map((type) => {
                                const Icon = type.icon;
                                const isSelected =
                                    workingPromotion.promotion_type_id ===
                                    type.id;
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
                                            "flex items-center justify-center gap-2 p-4 rounded-xl transition-colors flex-1 font-semibold",
                                            isSelected
                                                ? "bg-white text-primaryBg"
                                                : "bg-lighterBg/60 text-white/70 hover:bg-lighterBg hover:text-white",
                                        )}
                                    >
                                        <Icon className="w-5 h-5" />
                                        <span className="text-sm">
                                            {type.label}
                                        </span>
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
                        <div className="text-white/60">
                            {workingPromotion.is_catering_only && workingPromotion.min_purchase_quantity
                                ? `Best Promotion Value (At ${workingPromotion.min_purchase_quantity} guests)`
                                : "What are the details for this promotion's discount?"}
                        </div>
                        <div className="flex items-center gap-2">
                            <Input
                                placeholder="15"
                                onChange={(e) =>
                                    setWorkingData({
                                        ...workingPromotion,
                                        discount_value:
                                            parseFloat(e.target.value) || 0,
                                    })
                                }
                                value={workingPromotion.discount_value || ""}
                                type="number"
                                className="w-24 rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                            />
                            <span className="text-white/60">
                                {workingPromotion.promotion_type_id === 1
                                    ? "% off"
                                    : "$ off"}
                            </span>
                        </div>
                    </div>

                    {workingPromotion.is_catering_only && (
                        <div className="grid gap-2">
                            <div className="text-white/60">Bulk Discount — At what guest count should the best value kick in?</div>
                            <div className="flex items-center gap-2">
                                <Input
                                    placeholder="100"
                                    onChange={(e) =>
                                        setWorkingData({
                                            ...workingPromotion,
                                            min_purchase_quantity:
                                                parseInt(e.target.value) || null,
                                        })
                                    }
                                    value={workingPromotion.min_purchase_quantity ?? ""}
                                    type="number"
                                    className="w-24 rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                                />
                                <span className="text-white/60">guests</span>
                            </div>
                        </div>
                    )}

                    <div className="grid gap-2">
						<div className="text-white/60">What does this apply to?</div>
						<Listbox
							value={workingPromotion.discount_target_type}
							onChange={(value) =>
								setWorkingData({
									...workingPromotion,
									discount_target_type: value,
                                    discount_target_ids: [], // Reset IDs when type changes
								})
							}
						>
							<ListboxButton className="w-full flex items-center justify-between rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white outline-none focus:border-faintWhite transition-colors">
								<div>
									{discountTargetOptions.find(
										(opt) => opt.value === workingPromotion.discount_target_type
									)?.label ?? "All Items"}
								</div>
								<ChevronDown className="w-4 h-4 text-white/40" />
							</ListboxButton>
							<ListboxOptions className="mt-2 w-full rounded-xl border-2 border-faintWhite bg-primaryBg shadow-xl focus:outline-none z-[100]">
								{discountTargetOptions.map((option, i) => (
									<ListboxOption
										key={option.value ?? "all"}
										value={option.value}
                                        className={twMerge(
                                            "cursor-pointer p-4 transition-colors data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70",
                                            i === 0 ? "rounded-t-xl" : "",
                                            i === discountTargetOptions.length - 1
                                                ? "rounded-b-xl"
                                                : "",
                                        )}
									>
										{option.label}
									</ListboxOption>
								))}
							</ListboxOptions>
						</Listbox>
					</div>

                    {workingPromotion.discount_target_type && (
                        <div className="grid gap-2">
                            <div className="text-white/60">
                                Select specific {workingPromotion.discount_target_type === "category" ? "categories" : "items"}
                            </div>
                            <div className="flex flex-wrap gap-2 p-4 rounded-xl bg-lighterBg/40 border border-white/10">
                                {targetOptions.map((opt) => {
                                    const isSelected = workingPromotion.discount_target_ids?.includes(opt.id);
                                    return (
                                        <Button
                                            key={opt.id}
                                            onClick={() => handleTargetIdToggle(opt.id)}
                                            className={twMerge(
                                                "px-3 py-1.5 rounded-lg text-sm transition-colors border",
                                                isSelected 
                                                    ? "bg-white text-primaryBg border-white"
                                                    : "bg-transparent text-white/60 border-white/10 hover:border-white/40"
                                            )}
                                        >
                                            {opt.name}
                                        </Button>
                                    );
                                })}
                                {targetOptions.length === 0 && (
                                    <div className="text-white/40 text-sm italic">No options found.</div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="grid gap-2">
                        <div className="text-white/60">
                            Minimum Purchase Amount ($)
                        </div>
                        <div className="flex items-center gap-2">
                            <Input
                                placeholder="0.00"
                                onChange={(e) =>
                                    setWorkingData({
                                        ...workingPromotion,
                                        min_purchase_amount:
                                            parseFloat(e.target.value) * 100 ||
                                            undefined,
                                    })
                                }
                                value={
                                    workingPromotion.min_purchase_amount
                                        ? workingPromotion.min_purchase_amount /
                                          100
                                        : ""
                                }
                                type="number"
                                className="w-40 rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-4">
                    <div className="font-bold text-xl">Restrictions</div>

                    <div className="grid gap-2">
						<div className="text-white/60">Platform Availability</div>
						<Listbox
							value={workingPromotion.platforms}
							onChange={(value) =>
								setWorkingData({
									...workingPromotion,
									platforms: value,
								})
							}
						>
							<ListboxButton className="w-full flex items-center justify-between rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white outline-none focus:border-faintWhite transition-colors">
								<div>
									{platformOptions.find(
										(opt) => JSON.stringify(opt.value) === JSON.stringify(workingPromotion.platforms)
									)?.label ?? "All Platforms"}
								</div>
								<ChevronDown className="w-4 h-4 text-white/40" />
							</ListboxButton>
							<ListboxOptions className="mt-2 w-full rounded-xl border-2 border-faintWhite bg-primaryBg shadow-xl focus:outline-none z-[100]">
								{platformOptions.map((option, i) => (
									<ListboxOption
										key={JSON.stringify(option.value)}
										value={option.value}
                                        className={twMerge(
                                            "cursor-pointer p-4 transition-colors data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70",
                                            i === 0 ? "rounded-t-xl" : "",
                                            i === platformOptions.length - 1
                                                ? "rounded-b-xl"
                                                : "",
                                        )}
									>
										{option.label}
									</ListboxOption>
								))}
							</ListboxOptions>
						</Listbox>
					</div>

                    <div className="flex gap-4 items-center">
                        <Switch
                            checked={!workingPromotion.is_automatic}
                            onChange={(checked) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    is_automatic: !checked,
                                    promo_code: checked
                                        ? workingPromotion.promo_code
                                        : null,
                                })
                            }
                            className={twMerge(
                                "relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
                                !workingPromotion.is_automatic
                                    ? "bg-white/20"
                                    : "bg-lighterBg/60",
                            )}
                        >
                            <span
                                className={twMerge(
                                    "inline-block h-5 w-5 transform rounded-full transition-transform",
                                    !workingPromotion.is_automatic
                                        ? "translate-x-6 bg-white"
                                        : "translate-x-1 bg-white/60",
                                )}
                            />
                        </Switch>
                        <div className="text-white/60">Code Required?</div>
                    </div>

                    <div className="flex gap-4 items-center">
                        <Switch
                            checked={!!workingPromotion.is_catering_only}
                            onChange={(checked) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    is_catering_only: checked,
                                })
                            }
                            className={twMerge(
                                "relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
                                workingPromotion.is_catering_only
                                    ? "bg-white/20"
                                    : "bg-lighterBg/60",
                            )}
                        >
                            <span
                                className={twMerge(
                                    "inline-block h-5 w-5 transform rounded-full transition-transform",
                                    workingPromotion.is_catering_only
                                        ? "translate-x-6 bg-white"
                                        : "translate-x-1 bg-white/60",
                                )}
                            />
                        </Switch>
                        <div className="text-white/60">Catering Orders Only?</div>
                    </div>

                    {!workingPromotion.is_automatic && (
                        <div className="grid gap-2">
                            <div className="text-white/60">
                                Enter promo code
                            </div>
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
                                className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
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
                            onChange={() => {
                                setRestrictDates(!restrictDates);
                                setWorkingData({
                                    ...workingPromotion,
                                    start_date: restrictDates
                                        ? null
                                        : workingPromotion.start_date,
                                    end_date: restrictDates
                                        ? null
                                        : workingPromotion.end_date,
                                });
                            }}
                            className={twMerge(
                                "relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
                                restrictDates
                                    ? "bg-white/20"
                                    : "bg-lighterBg/60",
                            )}
                        >
                            <span
                                className={twMerge(
                                    "inline-block h-5 w-5 transform rounded-full transition-transform",
                                    restrictDates
                                        ? "translate-x-6 bg-white"
                                        : "translate-x-1 bg-white/60",
                                )}
                            />
                        </Switch>
                        <div className="text-white/60">
                            Restrict Start and End?
                        </div>
                    </div>

                    {restrictDates && (
                        <div className="grid gap-2">
                            <div className="text-white/60">
                                Select the start and end day.
                            </div>
                            <div className="flex gap-4">
                                <div className="relative flex-1">
                                    <Calendar
                                        strokeWidth={2.5}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white opacity-40 pointer-events-none"
                                    />
                                    <Input
                                        type="date"
                                        value={
                                            workingPromotion.start_date
                                                ? formatDate(
                                                      new Date(
                                                          workingPromotion.start_date,
                                                      ),
                                                      "yyyy-MM-dd",
                                                  )
                                                : ""
                                        }
                                        onChange={(e) =>
                                            setWorkingData({
                                                ...workingPromotion,
                                                start_date:
                                                    e.target.valueAsDate ??
                                                    undefined,
                                            })
                                        }
                                        className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 text-white outline-none focus:border-faintWhite transition-colors [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-0"
                                    />
                                </div>
                                <div className="relative flex-1">
                                    <Calendar
                                        strokeWidth={2.5}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white opacity-40 pointer-events-none"
                                    />
                                    <Input
                                        type="date"
                                        value={
                                            workingPromotion.end_date
                                                ? formatDate(
                                                      new Date(
                                                          workingPromotion.end_date,
                                                      ),
                                                      "yyyy-MM-dd",
                                                  )
                                                : ""
                                        }
                                        onChange={(e) =>
                                            setWorkingData({
                                                ...workingPromotion,
                                                end_date:
                                                    e.target.valueAsDate ??
                                                    undefined,
                                            })
                                        }
                                        className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 text-white outline-none focus:border-faintWhite transition-colors [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-0"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="grid gap-2">
                        <div className="text-white/60">
                            What frequency should this apply?
                        </div>

                        <Listbox
                            value={
                                workingPromotion.schedule_details_json?.interval
                            }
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
                            <ListboxButton className="w-full flex items-center justify-between rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white outline-none focus:border-faintWhite transition-colors">
                                <div>
                                    {frequencyOptions.find(
                                        (opt) =>
                                            opt ===
                                            workingPromotion
                                                .schedule_details_json
                                                ?.interval,
                                    ) ?? "Daily"}
                                </div>
                                <ChevronDown className="w-4 h-4 text-white/40" />
                            </ListboxButton>
                            <ListboxOptions className="mt-2 w-full rounded-xl border-2 border-faintWhite bg-primaryBg shadow-xl focus:outline-none z-[100]">
                                {frequencyOptions.map((option, i) => (
                                    <ListboxOption
                                        key={option}
                                        value={option}
                                        className={twMerge(
                                            "cursor-pointer p-4 transition-colors data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70",
                                            i === 0 ? "rounded-t-xl" : "",
                                            i === frequencyOptions.length - 1
                                                ? "rounded-b-xl"
                                                : "",
                                        )}
                                    >
                                        {option}
                                    </ListboxOption>
                                ))}
                            </ListboxOptions>
                        </Listbox>
                    </div>

                    {workingPromotion.schedule_details_json?.interval ===
                        "weekly" && (
                        <div className="grid gap-2">
                            <div className="text-white/60">
                                What days should this apply?
                            </div>
                            <div className="flex gap-2">
                                {days.map((day, index) => (
                                    <Button
                                        key={index}
                                        className={twMerge(
                                            "w-10 h-10 rounded-full transition-colors font-bold",
                                            workingPromotion.schedule_details_json?.days?.includes(
                                                index,
                                            )
                                                ? "bg-white text-primaryBg"
                                                : "bg-lighterBg/60 text-white/70 hover:bg-lighterBg hover:text-white",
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
                        <div className="text-white/60">
                            When during these days should it be active?
                        </div>
                        <div className="flex gap-4">
                            <div className="relative flex-1">
                                <Clock
                                    strokeWidth={2.5}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white opacity-40 pointer-events-none"
                                />
                                <Input
                                    type="time"
                                    value={
                                        workingPromotion.schedule_details_json
                                            ?.start_time || ""
                                    }
                                    onChange={(e) =>
                                        setWorkingData({
                                            ...workingPromotion,
                                            schedule_details_json: {
                                                ...workingPromotion.schedule_details_json,
                                                start_time: e.target.value,
                                            },
                                        })
                                    }
                                    className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 text-white outline-none focus:border-faintWhite transition-colors [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-0"
                                />
                            </div>
                            <div className="relative flex-1">
                                <Clock
                                    strokeWidth={2.5}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white opacity-40 pointer-events-none"
                                />
                                <Input
                                    type="time"
                                    value={
                                        workingPromotion.schedule_details_json
                                            ?.end_time || ""
                                    }
                                    onChange={(e) =>
                                        setWorkingData({
                                            ...workingPromotion,
                                            schedule_details_json: {
                                                ...workingPromotion.schedule_details_json,
                                                end_time: e.target.value,
                                            },
                                        })
                                    }
                                    className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 text-white outline-none focus:border-faintWhite transition-colors [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-0"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Locations */}
                <div className="flex flex-col gap-4">
                    <div className="font-bold text-xl">Locations</div>

                    <div className="text-white/60">
                        Where is the promotion available?
                    </div>

                    <div className="flex items-center gap-4">
                        <Switch
                            checked={!workingPromotion.location_id}
                            onChange={(checked) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    location_id: checked
                                        ? undefined
                                        : locations[0]?.location_id,
                                    franchise_id: franchiseId, // Always include franchise_id
                                })
                            }
                            className={twMerge(
                                "relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
                                !workingPromotion.location_id
                                    ? "bg-white/20"
                                    : "bg-lighterBg/60",
                            )}
                        >
                            <span
                                className={twMerge(
                                    "inline-block h-5 w-5 transform rounded-full transition-transform",
                                    !workingPromotion.location_id
                                        ? "translate-x-6 bg-white"
                                        : "translate-x-1 bg-white/60",
                                )}
                            />
                        </Switch>
                        <span className="text-white/60">All Locations</span>
                    </div>

                    {workingPromotion.location_id && (
                        <div className="grid gap-2">
                            <div className="text-white/60">
                                Select the locations.
                            </div>
                            {locations.map((location) => (
                                <label
                                    key={location.location_id}
                                    className="flex items-center gap-4 cursor-pointer"
                                >
                                    <Switch
                                        checked={
                                            workingPromotion.location_id ===
                                            location.location_id
                                        }
                                        onChange={() =>
                                            handleLocationChange(
                                                location.location_id,
                                            )
                                        }
                                        className={twMerge(
                                            "relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
                                            workingPromotion.location_id ===
                                                location.location_id
                                                ? "bg-white/20"
                                                : "bg-lighterBg/60",
                                        )}
                                    >
                                        <span
                                            className={twMerge(
                                                "inline-block h-5 w-5 transform rounded-full transition-transform",
                                                workingPromotion.location_id ===
                                                    location.location_id
                                                    ? "translate-x-6 bg-white"
                                                    : "translate-x-1 bg-white/60",
                                            )}
                                        />
                                    </Switch>
                                    <span className="text-white/80">
                                        {location.name}
                                    </span>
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
        discount_target_ids: [],
        discount_value: 0,
        promotion_type_id: 1,
        platforms: null,
        schedule_details_json: {
            interval: "daily",
        },
        is_automatic: true,
        is_active: true,
        is_catering_only: false,
        franchise_id: franchiseId,
        location_id: null,
        promo_code: null,
        start_date: null,
        end_date: null,
        min_purchase_amount: null,
        min_purchase_quantity: null,
    };
}
