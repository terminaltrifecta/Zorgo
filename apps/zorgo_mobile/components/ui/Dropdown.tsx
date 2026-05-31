import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    Dimensions,
    Modal,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const ROW_HEIGHT = 52;
const CARD_PADDING = 32;
const ITEM_GAP = 8;
const MAX_SHEET_RATIO = 0.55;

function getSheetHeight(optionCount: number) {
    const itemGaps = Math.max(0, optionCount - 1) * ITEM_GAP;
    const content = optionCount * ROW_HEIGHT + itemGaps + CARD_PADDING;
    return Math.min(Math.max(content, 160), SCREEN_HEIGHT * MAX_SHEET_RATIO);
}

interface DropdownProps<T> {
    selected?: T;
    setSelected: (selected: T) => void;
    isSelected: (option: T) => boolean;
    getLabel: (option: T) => string;
    options: T[];
    onChange?: (selected: T) => void;
}

export function Dropdown<T>({
    selected,
    setSelected,
    isSelected,
    getLabel,
    options,
    onChange,
}: DropdownProps<T>) {
    const insets = useSafeAreaInsets();
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);

    const bottomPadding = insets.bottom + 16;

    const sheetHeight = useMemo(
        () => getSheetHeight(options.length) + bottomPadding,
        [options.length, bottomPadding],
    );

    const translateY = useSharedValue(sheetHeight);
    const backdropOpacity = useSharedValue(0);

    const displayLabel = selected ? getLabel(selected) : "";

    const close = () => setOpen(false);

    useEffect(() => {
        if (open) {
            setMounted(true);
            translateY.value = sheetHeight;
            translateY.value = withTiming(0, { duration: 280 });
            backdropOpacity.value = withTiming(1, { duration: 280 });
        } else if (mounted) {
            translateY.value = withTiming(
                sheetHeight,
                { duration: 240 },
                (finished) => {
                    if (finished) {
                        runOnJS(setMounted)(false);
                    }
                },
            );
            backdropOpacity.value = withTiming(0, { duration: 240 });
        }
    }, [open, mounted, sheetHeight, translateY, backdropOpacity]);

    const sheetStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const backdropStyle = useAnimatedStyle(() => ({
        opacity: backdropOpacity.value,
    }));

    const handleSelect = (option: T) => {
        setSelected(option);
        onChange?.(option);
        close();
    };

    return (
        <>
            <View
                className={`overflow-hidden rounded-xl border-2 bg-primaryBg ${
                    open ? "border-faintWhite" : "border-transparent"
                }`}
            >
                <Pressable
                    className="p-2 px-4 flex-row items-center justify-between"
                    onPress={() => setOpen(true)}
                >
                    <Text
                        className="text-white text-lg flex-1"
                        numberOfLines={1}
                    >
                        {displayLabel}
                    </Text>
                    {open ? (
                        <ChevronUp color="white" size={20} />
                    ) : (
                        <ChevronDown color="white" size={20} />
                    )}
                </Pressable>
            </View>

            <Modal
                visible={mounted}
                transparent
                animationType="none"
                onRequestClose={close}
            >
                <View className="flex-1" pointerEvents="box-none">
                    <Pressable className="flex-1" onPress={close}>
                        <Animated.View
                            style={backdropStyle}
                            className="absolute inset-0 bg-darkerBg/75"
                        />
                    </Pressable>

                    <Animated.View
                        style={[
                            { height: sheetHeight, paddingBottom: bottomPadding },
                            sheetStyle,
                        ]}
                        className="absolute bottom-0 left-0 right-0 bg-darkerBg"
                    >
                        <View className="p-4 mx-4 flex-1 bg-primaryBg/50 border-2 border-white/10 rounded-[25px]">
                            <ScrollView
                                className="flex-1"
                                contentContainerClassName="gap-2"
                                showsVerticalScrollIndicator={false}
                            >
                                {options.map((option, index) => {
                                    const selectedOption = isSelected(option);
                                    return (
                                        <Pressable
                                            key={index}
                                            className={`flex-row items-center gap-3 p-3 px-4 rounded-2xl ${
                                                selectedOption
                                                    ? "bg-lighterBg"
                                                    : "opacity-50"
                                            }`}
                                            onPress={() =>
                                                handleSelect(option)
                                            }
                                        >
                                            <Text className="text-white text-xl font-medium">
                                                {getLabel(option)}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        </View>
                    </Animated.View>
                </View>
            </Modal>
        </>
    );
}
