import { useEffect, useMemo, useState } from "react";
import {
    View,
    Text,
    Pressable,
    ScrollView,
    ActivityIndicator,
} from "react-native";
import { Plus, Star } from "lucide-react-native";
import { theme } from "../../constants/theme";
import LocationStore from "@zorgo/universal/store/LocationStore";
import PromotionStore from "@zorgo/universal/store/PromotionStore";
import MenuStore from "@zorgo/universal/store/MenuStore";
import type { Promotion } from "@zorgo/universal/interfaces";
import { openPromotionModal } from "@/components/menu/MenuModalMounter";

export default function PromotionsPage() {
    const [promotionsLoading, setPromotionsLoading] = useState(false);

    const franchiseId = LocationStore((state) => state.franchiseId);
    const locations = LocationStore((state) => state.locations);
    const promotions = PromotionStore((state) => state.promotions);

    useEffect(() => {
        if (!franchiseId) return;

        let cancelled = false;

        const loadPromotions = async () => {
            setPromotionsLoading(true);
            try {
                MenuStore.getState().setFranchiseId(franchiseId);
                await MenuStore.getState().refreshLocalMenu();
                await PromotionStore.getState().getPromotions(franchiseId);
            } finally {
                if (!cancelled) setPromotionsLoading(false);
            }
        };

        void loadPromotions();

        return () => {
            cancelled = true;
        };
    }, [franchiseId]);

    const sortedPromotions = useMemo(
        () =>
            [...promotions].sort(
                (a, b) =>
                    getTimestamp(b.created_at) - getTimestamp(a.created_at),
            ),
        [promotions],
    );

    return (
        <View className="flex-1 gap-8">
            <Pressable
                className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                onPress={() => openPromotionModal()}
            >
                <Plus color="black" strokeWidth={2} width={25} height={25} />
                <Text className="text-primaryBg text-xl font-semibold">
                    New Promotion
                </Text>
            </Pressable>

            {!franchiseId ? (
                <Text className="text-white/60 text-lg">
                    Select a franchise on the Account tab to view promotions.
                </Text>
            ) : null}

            {promotionsLoading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={theme.white} size="large" />
                </View>
            ) : (
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="gap-8 pb-4"
                    showsVerticalScrollIndicator={false}
                >
                    {franchiseId && sortedPromotions.length === 0 ? (
                        <View className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5">
                            <Text className="text-white/60">
                                No promotions found.
                            </Text>
                        </View>
                    ) : null}

                    {sortedPromotions.map((promotion) => {
                        const locationName =
                            promotion.location_id == null
                                ? "All locations"
                                : (locations.find(
                                      (location) =>
                                          location.location_id ===
                                          promotion.location_id,
                                  )?.name ??
                                  `Location #${promotion.location_id}`);

                        const timeRange = renderTimeRange(promotion);

                        return (
                            <Pressable
                                key={promotion.id ?? promotion.name}
                                className="overflow-hidden bg-lighterBg rounded-2xl"
                                onPress={() => openPromotionModal(promotion.id)}
                            >
                                {/* header */}
                                <View className="p-4 px-6 gap-2 bg-lighterBg border-b border-faintWhite">
                                    {/* name and discount */}
                                    <View className="flex-row justify-between gap-4">
                                        <Text
                                            className="text-white text-xl font-medium flex-1"
                                            numberOfLines={2}
                                        >
                                            {promotion.name}
                                        </Text>

                                        <Text className="text-white text-lg opacity-75 font-semibold">
                                            {renderDiscount(promotion)}
                                        </Text>
                                    </View>
                                    {/* active/inactive and automatic/code */}
                                    <View className="flex-row items-center gap-2">
                                        <Text className="text-white text-lg font-medium bg-lightestBg rounded-full px-3 py-1">
                                            {promotion.is_active
                                                ? "Active"
                                                : "Inactive"}
                                        </Text>
                                        <Text className="text-white text-lg font-medium bg-lightestBg rounded-full px-3 py-1">
                                            {promotion.promo_code
                                                ? `Code: ${promotion.promo_code}`
                                                : "Automatic"}
                                        </Text>
                                    </View>
                                </View>
                                {/* details */}
                                <View className="p-4 px-6 gap-1">
                                    {(promotion.start_date ||
                                        promotion.end_date) && (
                                        <Text className="text-white text-lg opacity-60">
                                            {renderDateRange(
                                                promotion.start_date,
                                                promotion.end_date,
                                            )}
                                        </Text>
                                    )}
                                    {promotion.schedule_details_json?.days
                                        ?.length ? (
                                        <Text className="text-white text-lg opacity-60">
                                            On {renderDays(promotion)}
                                        </Text>
                                    ) : null}
                                    {timeRange ? (
                                        <Text className="text-white text-lg opacity-60">
                                            {timeRange}
                                        </Text>
                                    ) : null}
                                </View>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            )}
        </View>
    );
}

function renderDiscount(promotion: Promotion): string {
    if (promotion.promotion_type_id === 1) {
        return `${promotion.discount_value}% OFF`;
    }
    if (promotion.promotion_type_id === 2) {
        return `$${(promotion.discount_value / 100).toFixed(2)} OFF`;
    }
    return "";
}

function renderDateRange(
    startDate: Date | string | null,
    endDate: Date | string | null,
): string {
    const start = formatDate(startDate);
    const end = formatDate(endDate);

    if (start && end) return `From ${start} to ${end}`;
    if (start) return `Starts ${start}`;
    if (end) return `Until ${end}`;
    return "";
}

function formatDate(value: Date | string | null): string | null {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString();
}

function renderDays(promotion: Promotion): string {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return (
        promotion.schedule_details_json.days
            ?.map((index) => dayNames[index] ?? `Day ${index}`)
            .join(", ") ?? ""
    );
}

function renderTimeRange(promotion: Promotion): string | null {
    const start = promotion.schedule_details_json?.start_time;
    const end = promotion.schedule_details_json?.end_time;

    if (!start && !end) return null;
    if (start && end) return `From ${formatTime(start)} to ${formatTime(end)}`;
    if (start) return `Starts at ${formatTime(start)}`;
    return `Until ${formatTime(end ?? "")}`;
}

function formatTime(value: string): string {
    const [hoursRaw, minutesRaw] = value.split(":");
    const hours = Number(hoursRaw);
    const minutes = Number(minutesRaw);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;

    const period = hours >= 12 ? "PM" : "AM";
    const hour12 = hours % 12 || 12;
    const minutePadded = minutes.toString().padStart(2, "0");
    return `${hour12}:${minutePadded} ${period}`;
}

function getTimestamp(value?: string): number {
    if (!value) return 0;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}
