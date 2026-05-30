import { useEffect, useState } from "react";
import { Dimensions, Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const SHEET_HEIGHT = SCREEN_HEIGHT * 0.8;

interface BottomModalProps {
    visible: boolean;
    onClose: () => void;
    pages: any[];
    currentPage: number;
    setCurrentPage: (page: number) => void;
}

export default function BottomModal({
    visible,
    onClose,
    pages,
    currentPage,
    setCurrentPage,
}: BottomModalProps) {
    const insets = useSafeAreaInsets();
    const translateY = useSharedValue(SHEET_HEIGHT);
    const backdropOpacity = useSharedValue(0);
    const [mounted, setMounted] = useState(false);

    const bottomPadding = insets.bottom + 16;

    useEffect(() => {
        if (visible) {
            setMounted(true);
            translateY.value = SHEET_HEIGHT;
            translateY.value = withTiming(0, { duration: 280 });
            backdropOpacity.value = withTiming(1, { duration: 280 });
        } else if (mounted) {
            translateY.value = withTiming(
                SHEET_HEIGHT,
                { duration: 240 },
                (finished) => {
                    if (finished) {
                        runOnJS(setMounted)(false);
                    }
                },
            );
            backdropOpacity.value = withTiming(0, { duration: 240 });
        }
    }, [visible, mounted, translateY, backdropOpacity]);

    const sheetStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const backdropStyle = useAnimatedStyle(() => ({
        opacity: backdropOpacity.value,
    }));

    if (!mounted) {
        return null;
    }

    return (
        <View className="absolute inset-0 z-50" pointerEvents="box-none">
            <Pressable className="absolute inset-0" onPress={onClose}>
                <Animated.View
                    style={backdropStyle}
                    className="absolute inset-0 bg-primaryBg/50"
                />
            </Pressable>

            <Animated.View
                style={[{ height: SHEET_HEIGHT }, sheetStyle]}
                className="absolute bottom-0 left-0 right-0 bg-darkerBg rounded-t-2xl"
            >
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="p-4 pt-4 gap-1"
                    contentContainerStyle={{ paddingBottom: bottomPadding }}
                    showsVerticalScrollIndicator={false}
                >
                    {pages.map((page, index) => {
                        const isCurrentPage = index === currentPage;

                        return (
                            <Pressable
                                key={index}
                                className={`flex-row items-center gap-3 p-5 px-4 rounded-xl ${
                                    isCurrentPage
                                        ? "bg-lighterBg/70"
                                        : "opacity-50"
                                }`}
                                onPress={() => {
                                    setCurrentPage(index);
                                    onClose();
                                }}
                            >
                                {page.icon}
                                <Text className="text-white text-xl font-medium">
                                    {page.name}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            </Animated.View>
        </View>
    );
}
