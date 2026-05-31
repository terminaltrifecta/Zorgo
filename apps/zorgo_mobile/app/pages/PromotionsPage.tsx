import { useEffect, useMemo, useState } from "react";
import {
    View,
    Text,
    Pressable,
    ScrollView,
    ActivityIndicator,
} from "react-native";
import { Plus } from "lucide-react-native";
import { theme } from "../../constants/theme";
import LocationStore from "@zorgo/universal/store/LocationStore";
import PromotionStore from "@zorgo/universal/store/PromotionStore";
import MenuStore from "@zorgo/universal/store/MenuStore";
import type { Promotion } from "@zorgo/universal/interfaces";
import { isPromotionCurrentlyApplicable } from "@zorgo/universal/utils/priceUtils";
import { openPromotionModal } from "@/components/menu/MenuModalMounter";

export default function PromotionsPage() {
    const [promotionsLoading, setPromotionsLoading] = useState(false);
    const [now, setNow] = useState(() => new Date());

    const franchiseId = LocationStore((state) => state.franchiseId);
    const promotions = PromotionStore((state) => state.promotions);

    useEffect(() => {
        const intervalId = setInterval(() => setNow(new Date()), 60_000);
        return () => clearInterval(intervalId);
    }, []);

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
                    {/* Title */}
                    <View className="gap-2">
                        <Text className="text-white text-4xl font-bold">
                            Promotions
                        </Text>
                        <Text className="text-white text-lg opacity-75">
                            Create promotions and schedule discounts.
                        </Text>
                    </View>
                    {/* New promotion button */}
                    <Pressable
                        className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                        onPress={() => openPromotionModal()}
                    >
                        <Plus
                            color="black"
                            strokeWidth={2}
                            width={25}
                            height={25}
                        />
                        <Text className="text-primaryBg text-xl font-semibold">
                            New Promotion
                        </Text>
                    </Pressable>
                    <View className="h-[1px] bg-white/10 w-full" />

                    {/* The list of promotions */}

                    {!franchiseId ? (
                        <Text className="text-white/60 text-lg">
                            Select a franchise on the Account tab to view
                            promotions.
                        </Text>
                    ) : null}
                    {franchiseId && sortedPromotions.length === 0 ? (
                        <View className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5">
                            <Text className="text-white/60">
                                No promotions found.
                            </Text>
                        </View>
                    ) : null}

                    {sortedPromotions.map((promotion) => {
                        const isApplicable = isPromotionCurrentlyApplicable(
                            promotion,
                            now,
                        );

                        return (
                            <Pressable
                                key={promotion.id ?? promotion.name}
                                className="py-2 flex-row items-center gap-4"
                                onPress={() => openPromotionModal(promotion.id)}
                            >
                                <View
                                    className={
                                        isApplicable
                                            ? "w-4 h-4 rounded-full border-2 border-white/50 bg-green-500"
                                            : "w-4 h-4 rounded-full border-2 border-white/25"
                                    }
                                />

                                <View className="gap-1">
                                    <Text
                                        className="text-white text-xl font-medium"
                                        numberOfLines={2}
                                    >
                                        {promotion.name}
                                    </Text>

                                    <Text className="text-white text-lg opacity-50">
                                        {renderApplicationTag(promotion)}
                                    </Text>
                                </View>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            )}
        </View>
    );
}

function renderDiscountAmount(promotion: Promotion): string {
    if (promotion.promotion_type_id === 1) {
        return `${promotion.discount_value}%`;
    }
    if (promotion.promotion_type_id === 2) {
        return `$${(promotion.discount_value / 100).toFixed(2)}`;
    }
    return "";
}

function renderApplicationTag(promotion: Promotion): string {
    const discount = renderDiscountAmount(promotion);

    if (promotion.promo_code) {
        return discount
            ? `${discount} with code ${promotion.promo_code}`
            : `Code: ${promotion.promo_code}`;
    }

    return discount
        ? `${discount} applied automatically`
        : "Applied automatically";
}

function getTimestamp(value?: string): number {
    if (!value) return 0;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}
