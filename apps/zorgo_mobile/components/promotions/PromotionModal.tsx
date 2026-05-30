import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Percent, Tag } from "lucide-react-native";
import type { Promotion } from "@zorgo/universal/interfaces";
import { Platforms } from "@zorgo/universal/interfaces";
import LocationStore from "@zorgo/universal/store/LocationStore";
import MenuStore from "@zorgo/universal/store/MenuStore";
import PromotionStore from "@zorgo/universal/store/PromotionStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import ModalBase from "../menu/ModalBase";
import type { OptionPickerOption } from "./OptionPicker";
import { Dropdown } from "@/components/ui/Dropdown";
import ToggleSwitch from "./ToggleSwitch";

const promotionTypes = [
    { id: 1, label: "Percent Off", icon: Percent },
    { id: 2, label: "Price Off", icon: Tag },
] as const;

const platformOptions = [
    { value: null as Platforms[] | null, label: "All Platforms" },
    { value: [Platforms.Website], label: "Website Only" },
    { value: [Platforms.Kiosk], label: "Kiosk Only" },
    { value: [Platforms.Pos], label: "POS Only" },
    {
        value: [Platforms.Website, Platforms.Kiosk],
        label: "Online Only (Web + Kiosk)",
    },
];

const discountTargetOptions = [
    { value: null as Promotion["discount_target_type"], label: "All Items" },
    { value: "category" as const, label: "Categories" },
    { value: "item" as const, label: "Items" },
];

const frequencyOptions = [
    { value: "daily" as const, label: "Daily" },
    { value: "weekly" as const, label: "Weekly" },
];

const dayLabels = ["S", "M", "T", "W", "R", "F", "S"];

interface PromotionModalProps {
    promotionId?: number;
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
        franchise_id: franchiseId,
        location_id: null,
        promo_code: null,
        start_date: null,
        end_date: null,
        min_purchase_amount: null,
        min_purchase_quantity: null,
    };
}

export function PromotionModal({ promotionId }: PromotionModalProps) {
    const promotions = PromotionStore((state) => state.promotions);
    const menuItems = MenuStore((state) => state.items);
    const categories = MenuStore((state) => state.categories);

    const close = useModalStore((state) => state.close);
    const setWorkingData = useModalStore((state) => state.setWorkingData);

    const franchiseId = LocationStore((state) => state.franchiseId);
    const locations = LocationStore((state) => state.locations);

    const workingPromotion = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Promotion | undefined;

    const originalPromotion = promotions.find((p) => p.id === promotionId);

    const [restrictDates, setRestrictDates] = useState(false);

    useEffect(() => {
        if (workingPromotion) return;
        if (!originalPromotion && !franchiseId) return;

        setWorkingData(originalPromotion ?? createDefaultPromotion(franchiseId));
    }, [workingPromotion, originalPromotion, franchiseId, setWorkingData]);

    useEffect(() => {
        if (!workingPromotion) return;
        setRestrictDates(
            Boolean(workingPromotion.start_date || workingPromotion.end_date),
        );
    }, [workingPromotion?.id]);

    const targetOptions = useMemo(() => {
        if (!workingPromotion?.discount_target_type) return [];
        if (workingPromotion.discount_target_type === "category") {
            return categories.map((c) => ({
                id: c.category_id,
                name: c.name,
            }));
        }
        if (workingPromotion.discount_target_type === "item") {
            return menuItems.map((i) => ({
                id: i.base_item_id,
                name: i.name,
            }));
        }
        return [];
    }, [workingPromotion?.discount_target_type, categories, menuItems]);

    const isModified = useMemo(() => {
        if (!workingPromotion) return false;
        if (!originalPromotion) {
            return (
                workingPromotion.name.trim().length > 0 ||
                workingPromotion.discount_value > 0
            );
        }
        return (
            JSON.stringify(workingPromotion) !==
            JSON.stringify(originalPromotion)
        );
    }, [workingPromotion, originalPromotion]);

    if (!workingPromotion) return null;

    const isValid =
        workingPromotion.name.trim().length > 0 &&
        workingPromotion.discount_value > 0;

    const handleTargetIdToggle = (id: number) => {
        const currentIds = workingPromotion.discount_target_ids || [];
        const newIds = currentIds.includes(id)
            ? currentIds.filter((targetId) => targetId !== id)
            : [...currentIds, id];

        setWorkingData({
            ...workingPromotion,
            discount_target_ids: newIds,
        });
    };

    const handleDayClick = (index: number) => {
        const currentDays = workingPromotion.schedule_details_json.days ?? [];
        const newDays = currentDays.includes(index)
            ? currentDays.filter((day) => day !== index)
            : [...currentDays, index];

        setWorkingData({
            ...workingPromotion,
            schedule_details_json: {
                ...workingPromotion.schedule_details_json,
                days: newDays,
            },
        });
    };

    const handleSave = async () => {
        if (originalPromotion) {
            await PromotionStore.getState().updatePromotion(workingPromotion);
        } else {
            await PromotionStore.getState().addPromotion(workingPromotion);
        }
        close();
    };

    const handleDelete = originalPromotion
        ? async () => {
              await PromotionStore.getState().deletePromotion(
                  originalPromotion.id!,
              );
              close();
          }
        : undefined;

    const discountSuffix =
        workingPromotion.promotion_type_id === 1 ? "% off" : "$ off";

    return (
        <ModalBase
            title="Customize Your Promotion"
            description="Set up the details of your promotion."
            isModified={isModified}
            onSave={() => void handleSave()}
            saveDisabled={!isValid}
            onDelete={
                handleDelete
                    ? () => {
                          void handleDelete();
                      }
                    : undefined
            }
            deleteLabel="Delete Promotion"
        >
            <View className="gap-8">
                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">
                        Basic Information
                    </Text>

                    <View className="gap-2">
                        <Text className="text-white/60">
                            Enter the name of the promotion.
                        </Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            placeholder="Lunch Special"
                            placeholderTextColor="rgba(255,255,255,0.4)"
                            value={workingPromotion.name}
                            onChangeText={(name) =>
                                setWorkingData({ ...workingPromotion, name })
                            }
                        />
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60">
                            Enter a description for the promotion.
                        </Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            placeholder="Get 10% off all tacos every Tuesday!"
                            placeholderTextColor="rgba(255,255,255,0.4)"
                            value={workingPromotion.description || ""}
                            onChangeText={(description) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    description,
                                })
                            }
                        />
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60">
                            Select the type of promotion.
                        </Text>
                        <View className="flex-row gap-2">
                            {promotionTypes.map((type) => {
                                const Icon = type.icon;
                                const isSelected =
                                    workingPromotion.promotion_type_id ===
                                    type.id;

                                return (
                                    <Pressable
                                        key={type.id}
                                        onPress={() =>
                                            setWorkingData({
                                                ...workingPromotion,
                                                promotion_type_id: type.id,
                                            })
                                        }
                                        className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl p-4 ${
                                            isSelected
                                                ? "bg-white"
                                                : "bg-lighterBg/60"
                                        }`}
                                    >
                                        <Icon
                                            color={
                                                isSelected ? "#1E1E24" : "white"
                                            }
                                            size={20}
                                        />
                                        <Text
                                            className={`text-sm font-semibold ${
                                                isSelected
                                                    ? "text-primaryBg"
                                                    : "text-white/70"
                                            }`}
                                        >
                                            {type.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                </View>

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">Pricing</Text>

                    <View className="gap-2">
                        <Text className="text-white/60">
                            What are the details for this promotion's discount?
                        </Text>
                        <View className="flex-row items-center gap-2">
                            <TextInput
                                className="w-24 rounded-xl bg-lighterBg p-4 text-white text-lg"
                                placeholder="15"
                                placeholderTextColor="rgba(255,255,255,0.4)"
                                keyboardType="decimal-pad"
                                value={
                                    workingPromotion.discount_value
                                        ? String(workingPromotion.discount_value)
                                        : ""
                                }
                                onChangeText={(text) =>
                                    setWorkingData({
                                        ...workingPromotion,
                                        discount_value: parseFloat(text) || 0,
                                    })
                                }
                            />
                            <Text className="text-white/60">
                                {discountSuffix}
                            </Text>
                        </View>
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60">
                            What does this apply to?
                        </Text>
                        <Dropdown<
                            OptionPickerOption<
                                Promotion["discount_target_type"]
                            >
                        >
                            selected={discountTargetOptions.find(
                                (option) =>
                                    option.value ===
                                    workingPromotion.discount_target_type,
                            )}
                            setSelected={(option) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    discount_target_type: option.value,
                                    discount_target_ids: [],
                                })
                            }
                            isSelected={(option) =>
                                option.value ===
                                workingPromotion.discount_target_type
                            }
                            getLabel={(option) => option.label}
                            options={discountTargetOptions}
                        />
                    </View>

                    {workingPromotion.discount_target_type ? (
                        <View className="gap-2">
                            <Text className="text-white/60">
                                Select specific{" "}
                                {workingPromotion.discount_target_type ===
                                "category"
                                    ? "categories"
                                    : "items"}
                            </Text>
                            <View className="flex-row flex-wrap gap-2 rounded-xl border border-white/10 bg-lighterBg/40 p-4">
                                {targetOptions.map((opt) => {
                                    const isSelected =
                                        workingPromotion.discount_target_ids?.includes(
                                            opt.id,
                                        );

                                    return (
                                        <Pressable
                                            key={opt.id}
                                            onPress={() =>
                                                handleTargetIdToggle(opt.id)
                                            }
                                            className={`rounded-lg border px-3 py-1.5 ${
                                                isSelected
                                                    ? "border-white bg-white"
                                                    : "border-white/10 bg-transparent"
                                            }`}
                                        >
                                            <Text
                                                className={`text-sm ${
                                                    isSelected
                                                        ? "text-primaryBg font-semibold"
                                                        : "text-white/60"
                                                }`}
                                            >
                                                {opt.name}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                                {targetOptions.length === 0 ? (
                                    <Text className="text-white/40 text-sm italic">
                                        No options found.
                                    </Text>
                                ) : null}
                            </View>
                        </View>
                    ) : null}

                    <View className="gap-2">
                        <Text className="text-white/60">
                            Minimum Purchase Amount ($)
                        </Text>
                        <TextInput
                            className="w-40 rounded-xl bg-lighterBg p-4 text-white text-lg"
                            placeholder="0.00"
                            placeholderTextColor="rgba(255,255,255,0.4)"
                            keyboardType="decimal-pad"
                            value={
                                workingPromotion.min_purchase_amount
                                    ? String(
                                          workingPromotion.min_purchase_amount /
                                              100,
                                      )
                                    : ""
                            }
                            onChangeText={(text) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    min_purchase_amount: text
                                        ? Math.round(parseFloat(text) * 100)
                                        : null,
                                })
                            }
                        />
                    </View>
                </View>

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">
                        Restrictions
                    </Text>

                    <View className="gap-2">
                        <Text className="text-white/60">
                            Platform Availability
                        </Text>
                        <Dropdown<OptionPickerOption<Platforms[] | null>>
                            selected={platformOptions.find(
                                (option) =>
                                    JSON.stringify(option.value) ===
                                    JSON.stringify(
                                        workingPromotion.platforms ?? null,
                                    ),
                            )}
                            setSelected={(option) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    platforms: option.value,
                                })
                            }
                            isSelected={(option) =>
                                JSON.stringify(option.value) ===
                                JSON.stringify(
                                    workingPromotion.platforms ?? null,
                                )
                            }
                            getLabel={(option) => option.label}
                            options={platformOptions}
                        />
                    </View>

                    <View className="flex-row items-center gap-4">
                        <ToggleSwitch
                            value={!workingPromotion.is_automatic}
                            onChange={(codeRequired) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    is_automatic: !codeRequired,
                                    promo_code: codeRequired
                                        ? workingPromotion.promo_code
                                        : null,
                                })
                            }
                        />
                        <Text className="text-white/60">Code Required?</Text>
                    </View>

                    {!workingPromotion.is_automatic ? (
                        <View className="gap-2">
                            <Text className="text-white/60">
                                Enter promo code
                            </Text>
                            <TextInput
                                className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                                placeholder="LUNCH15"
                                placeholderTextColor="rgba(255,255,255,0.4)"
                                autoCapitalize="characters"
                                value={workingPromotion.promo_code || ""}
                                onChangeText={(promo_code) =>
                                    setWorkingData({
                                        ...workingPromotion,
                                        promo_code,
                                    })
                                }
                            />
                        </View>
                    ) : null}
                </View>

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">
                        Scheduling
                    </Text>

                    <View className="flex-row items-center gap-4">
                        <ToggleSwitch
                            value={restrictDates}
                            onChange={(enabled) => {
                                setRestrictDates(enabled);
                                setWorkingData({
                                    ...workingPromotion,
                                    start_date: enabled
                                        ? workingPromotion.start_date
                                        : null,
                                    end_date: enabled
                                        ? workingPromotion.end_date
                                        : null,
                                });
                            }}
                        />
                        <Text className="text-white/60">
                            Restrict Start and End?
                        </Text>
                    </View>

                    {restrictDates ? (
                        <View className="gap-2">
                            <Text className="text-white/60">
                                Start and end dates (YYYY-MM-DD)
                            </Text>
                            <View className="flex-row gap-4">
                                <TextInput
                                    className="flex-1 rounded-xl bg-lighterBg p-4 text-white text-lg"
                                    placeholder="Start date"
                                    placeholderTextColor="rgba(255,255,255,0.4)"
                                    value={formatDateInput(
                                        workingPromotion.start_date,
                                    )}
                                    onChangeText={(text) =>
                                        setWorkingData({
                                            ...workingPromotion,
                                            start_date: parseDateInput(text),
                                        })
                                    }
                                />
                                <TextInput
                                    className="flex-1 rounded-xl bg-lighterBg p-4 text-white text-lg"
                                    placeholder="End date"
                                    placeholderTextColor="rgba(255,255,255,0.4)"
                                    value={formatDateInput(
                                        workingPromotion.end_date,
                                    )}
                                    onChangeText={(text) =>
                                        setWorkingData({
                                            ...workingPromotion,
                                            end_date: parseDateInput(text),
                                        })
                                    }
                                />
                            </View>
                        </View>
                    ) : null}

                    <View className="gap-2">
                        <Text className="text-white/60">
                            What frequency should this apply?
                        </Text>
                        <Dropdown<
                            OptionPickerOption<
                                NonNullable<
                                    Promotion["schedule_details_json"]
                                >["interval"]
                            >
                        >
                            selected={frequencyOptions.find(
                                (option) =>
                                    option.value ===
                                    (workingPromotion.schedule_details_json
                                        ?.interval ?? "daily"),
                            )}
                            setSelected={(option) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    schedule_details_json: {
                                        ...workingPromotion.schedule_details_json,
                                        interval: option.value,
                                    },
                                })
                            }
                            isSelected={(option) =>
                                option.value ===
                                (workingPromotion.schedule_details_json
                                    ?.interval ?? "daily")
                            }
                            getLabel={(option) => option.label}
                            options={frequencyOptions}
                        />
                    </View>

                    {workingPromotion.schedule_details_json?.interval ===
                    "weekly" ? (
                        <View className="gap-2">
                            <Text className="text-white/60">
                                What days should this apply?
                            </Text>
                            <View className="flex-row gap-2">
                                {dayLabels.map((day, index) => {
                                    const isActive =
                                        workingPromotion.schedule_details_json.days?.includes(
                                            index,
                                        );

                                    return (
                                        <Pressable
                                            key={index}
                                            onPress={() =>
                                                handleDayClick(index)
                                            }
                                            className={`h-10 w-10 items-center justify-center rounded-full ${
                                                isActive
                                                    ? "bg-white"
                                                    : "bg-lighterBg/60"
                                            }`}
                                        >
                                            <Text
                                                className={`font-bold ${
                                                    isActive
                                                        ? "text-primaryBg"
                                                        : "text-white/70"
                                                }`}
                                            >
                                                {day}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    ) : null}

                    <View className="gap-2">
                        <Text className="text-white/60">
                            When during these days should it be active? (HH:mm)
                        </Text>
                        <View className="flex-row gap-4">
                            <TextInput
                                className="flex-1 rounded-xl bg-lighterBg p-4 text-white text-lg"
                                placeholder="09:00"
                                placeholderTextColor="rgba(255,255,255,0.4)"
                                value={
                                    workingPromotion.schedule_details_json
                                        ?.start_time || ""
                                }
                                onChangeText={(start_time) =>
                                    setWorkingData({
                                        ...workingPromotion,
                                        schedule_details_json: {
                                            ...workingPromotion.schedule_details_json,
                                            start_time,
                                        },
                                    })
                                }
                            />
                            <TextInput
                                className="flex-1 rounded-xl bg-lighterBg p-4 text-white text-lg"
                                placeholder="17:00"
                                placeholderTextColor="rgba(255,255,255,0.4)"
                                value={
                                    workingPromotion.schedule_details_json
                                        ?.end_time || ""
                                }
                                onChangeText={(end_time) =>
                                    setWorkingData({
                                        ...workingPromotion,
                                        schedule_details_json: {
                                            ...workingPromotion.schedule_details_json,
                                            end_time,
                                        },
                                    })
                                }
                            />
                        </View>
                    </View>
                </View>

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">
                        Locations
                    </Text>
                    <Text className="text-white/60">
                        Where is the promotion available?
                    </Text>

                    <View className="flex-row items-center gap-4">
                        <ToggleSwitch
                            value={workingPromotion.location_id == null}
                            onChange={(allLocations) =>
                                setWorkingData({
                                    ...workingPromotion,
                                    location_id: allLocations
                                        ? null
                                        : (locations[0]?.location_id ?? null),
                                    franchise_id: franchiseId,
                                })
                            }
                        />
                        <Text className="text-white/60">All Locations</Text>
                    </View>

                    {workingPromotion.location_id != null ? (
                        <View className="gap-3">
                            <Text className="text-white/60">
                                Select the location.
                            </Text>
                            {locations.map((location) => (
                                <Pressable
                                    key={location.location_id}
                                    onPress={() =>
                                        setWorkingData({
                                            ...workingPromotion,
                                            location_id: location.location_id,
                                            franchise_id: franchiseId,
                                        })
                                    }
                                    className="flex-row items-center gap-4"
                                >
                                    <ToggleSwitch
                                        value={
                                            workingPromotion.location_id ===
                                            location.location_id
                                        }
                                        onChange={() =>
                                            setWorkingData({
                                                ...workingPromotion,
                                                location_id:
                                                    location.location_id,
                                                franchise_id: franchiseId,
                                            })
                                        }
                                    />
                                    <Text className="text-white/80 text-lg">
                                        {location.name}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    ) : null}
                </View>
            </View>
        </ModalBase>
    );
}

function formatDateInput(value: Date | string | null | undefined): string {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function parseDateInput(text: string): Date | null {
    const trimmed = text.trim();
    if (!trimmed) return null;

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (!match) return null;

    const date = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
    );
    return Number.isNaN(date.getTime()) ? null : date;
}
