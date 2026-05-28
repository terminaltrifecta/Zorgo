import "../../../../global.css";
import { Text, View, StyleSheet, LayoutChangeEvent } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import { OrderItem } from "@zorgo/universal";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Minus, Plus, Trash } from "iconoir-react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { groupSelectionsByName, getRemovedComponents } from "@zorgo/universal/utils/orderUtils";

const DEFAULT_ACTION_WIDTH = 160;

const ICON = { width: 26, height: 26, color: "white", strokeWidth: 2.4 } as const;
const SPRING = { damping: 20, stiffness: 300, mass: 0.8 };
const PRESS_SPRING = { damping: 18, stiffness: 520, mass: 0.45 };
const RETURN_SPRING = { damping: 16, stiffness: 380, mass: 0.55 };

export type ItemRowProps = {
    item: OrderItem;
    onPress: () => void;
    onRemove: () => void;
    onQuantityChange: (quantity: number) => void;
};

export const ItemRow = memo(function ItemRow({
    item,
    onPress,
    onRemove,
    onQuantityChange,
}: ItemRowProps) {
    const [optimisticQuantity, setOptimisticQuantity] = useState(item.quantity);
    const [isRemoved, setIsRemoved] = useState(false);

    useEffect(() => {
        setOptimisticQuantity(item.quantity);
        setIsRemoved(false);
    }, [item]);

    const translateX = useSharedValue(0);
    const startX = useSharedValue(0);
    const leftActionWidth = useSharedValue(DEFAULT_ACTION_WIDTH);
    const rightActionWidth = useSharedValue(DEFAULT_ACTION_WIDTH);
    const rowScale = useSharedValue(1);
    const rowOpacity = useSharedValue(1);

    const handleRemove = useCallback(() => {
        setIsRemoved(true);
        onRemove();
    }, [onRemove]);

    const handleQuantityChange = useCallback(
        (nextQty: number) => {
            if (nextQty <= 0) {
                handleRemove();
                return;
            }
            setOptimisticQuantity(nextQty);
            onQuantityChange(nextQty);
        },
        [handleRemove, onQuantityChange],
    );

    const closeRow = useCallback(() => {
        translateX.value = withSpring(0, SPRING);
    }, [translateX]);

    const handleDecrement = useCallback(() => {
        handleQuantityChange(optimisticQuantity - 1);
    }, [handleQuantityChange, optimisticQuantity]);

    const handleIncrement = useCallback(() => {
        handleQuantityChange(optimisticQuantity + 1);
    }, [handleQuantityChange, optimisticQuantity]);

    const handleRemoveWithClose = useCallback(() => {
        closeRow();
        handleRemove();
    }, [closeRow, handleRemove]);

    const handleActionsLayout = useCallback(
        (event: LayoutChangeEvent) => {
            const halfWidth = event.nativeEvent.layout.width / 2;
            leftActionWidth.value = halfWidth;
            rightActionWidth.value = halfWidth;
        },
        [leftActionWidth, rightActionWidth],
    );

    const panGesture = Gesture.Pan()
        .activeOffsetX([-8, 8])
        .failOffsetY([-20, 20])
        .onStart(() => {
            "worklet";
            startX.value = translateX.value;
        })
        .onUpdate((e) => {
            "worklet";
            const next = startX.value + e.translationX;
            const leftWidth = leftActionWidth.value;
            const rightWidth = rightActionWidth.value;
            translateX.value = Math.max(
                -rightWidth,
                Math.min(leftWidth, next),
            );
        })
        .onEnd((e) => {
            "worklet";
            const pos = translateX.value;
            const vel = e.velocityX;
            const sx = startX.value;
            const leftWidth = leftActionWidth.value;
            const rightWidth = rightActionWidth.value;

            const leftOpenStart = sx >= leftWidth * 0.5;
            const rightOpenStart = sx <= -rightWidth * 0.5;

            if (leftOpenStart) {
                if (vel > 150 || (pos >= 0 && pos < leftWidth * 0.45)) {
                    translateX.value = withSpring(0, SPRING);
                } else if (
                    pos < -rightWidth * 0.55 ||
                    (pos < -12 && vel < -650)
                ) {
                    translateX.value = withSpring(-rightWidth, SPRING);
                } else if (pos < 0) {
                    translateX.value = withSpring(0, SPRING);
                } else {
                    translateX.value = withSpring(leftWidth, SPRING);
                }
                return;
            }

            if (rightOpenStart) {
                if (vel < -150 || (pos <= 0 && pos > -rightWidth * 0.45)) {
                    translateX.value = withSpring(0, SPRING);
                } else if (
                    pos > leftWidth * 0.55 ||
                    (pos > 12 && vel > 650)
                ) {
                    translateX.value = withSpring(leftWidth, SPRING);
                } else if (pos > 0) {
                    translateX.value = withSpring(0, SPRING);
                } else {
                    translateX.value = withSpring(-rightWidth, SPRING);
                }
                return;
            }

            if (pos > leftWidth / 2 || vel > 500) {
                translateX.value = withSpring(leftWidth, SPRING);
            } else if (pos < -rightWidth / 2 || vel < -500) {
                translateX.value = withSpring(-rightWidth, SPRING);
            } else {
                translateX.value = withSpring(0, SPRING);
            }
        });

    const tapGesture = Gesture.Tap()
        .maxDistance(10)
        .onBegin(() => {
            "worklet";
            rowScale.value = withSpring(0.97, PRESS_SPRING);
            rowOpacity.value = withSpring(0.88, PRESS_SPRING);
        })
        .onFinalize(() => {
            "worklet";
            rowScale.value = withSpring(1, RETURN_SPRING);
            rowOpacity.value = withSpring(1, RETURN_SPRING);
        })
        .onEnd((_, success) => {
            "worklet";
            if (!success) return;
            if (Math.abs(translateX.value) > 5) {
                translateX.value = withSpring(0, SPRING);
            } else {
                runOnJS(onPress)();
            }
        });

    const gesture = Gesture.Exclusive(panGesture, tapGesture);

    const rowStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: translateX.value }, { scale: rowScale.value }],
        opacity: rowOpacity.value,
    }));

    if (isRemoved) return null;

    const totalPrice = calculateItemPrice({ ...item, quantity: optimisticQuantity });
    const selections = groupSelectionsByName(item);
    const removedDefaults = getRemovedComponents(item);

    return (
        <View className="mt-2 rounded-xl" style={styles.itemShadowWrap}>
            <View className="rounded-xl overflow-hidden">
                <View className="flex-row items-stretch" style={styles.actionsLayer} onLayout={handleActionsLayout}>
                    <View style={styles.actionGroup}>
                        <View
                            className="flex-row bg-[#44444E] border-2 border-[rgba(255,255,255,0.15)] rounded-xl overflow-hidden"
                            style={styles.leftActions}
                        >
                            <AnimatedButton
                                className="flex-1 items-center justify-center bg-lighterBg"
                                style={styles.actionButtonOuter}
                                innerStyle={styles.actionButtonInner}
                                onPress={handleDecrement}
                            >
                                <Minus {...ICON} />
                            </AnimatedButton>
                            <View className="w-px bg-[rgba(255,255,255,0.15)]" />
                            <AnimatedButton
                                className="flex-1 items-center justify-center bg-lighterBg"
                                style={styles.actionButtonOuter}
                                innerStyle={styles.actionButtonInner}
                                onPress={handleIncrement}
                            >
                                <Plus {...ICON} />
                            </AnimatedButton>
                        </View>
                    </View>

                    <View style={styles.actionGroup}>
                        <AnimatedButton
                            className="items-center justify-center gap-1 bg-red-600 px-2 border-2 border-[rgba(255,255,255,0.15)] rounded-xl overflow-hidden"
                            style={styles.removeBtn}
                            innerStyle={styles.actionButtonInner}
                            onPress={handleRemoveWithClose}
                        >
                            <Trash {...ICON} />
                            <Text className="text-white text-[13px] font-semibold text-center">Remove</Text>
                        </AnimatedButton>
                    </View>
                </View>

                <GestureDetector gesture={gesture}>
                    <Animated.View
                        className="flex-col gap-1.5 rounded-xl bg-[#32323C] py-3 px-3 min-h-16"
                        style={rowStyle}
                    >
                        <View className="flex-1 gap-1 w-full">
                            <View className="flex-row items-baseline gap-2.5 w-full">
                                <Text className="text-xl leading-[26px] text-white font-semibold shrink-0">
                                    {optimisticQuantity} x
                                </Text>
                                <Text className="flex-1 shrink text-xl leading-[26px] text-white font-semibold min-w-0" numberOfLines={2}>
                                    {item.name}
                                </Text>
                                {item.discount_amount ? (
                                    <View className="flex-row items-baseline gap-1">
                                        <Text className="text-lg leading-[26px] text-white font-semibold opacity-75 shrink-0 text-right">
                                            ${((totalPrice - item.discount_amount) / 100).toFixed(2)}
                                        </Text>
                                        <Text className="text-[11px] leading-[26px] text-white font-semibold opacity-[0.45] shrink-0 text-right line-through">
                                            ${(totalPrice / 100).toFixed(2)}
                                        </Text>
                                    </View>
                                ) : (
                                    <Text className="text-lg leading-[26px] text-white font-semibold opacity-75 shrink-0 text-right">
                                        ${(totalPrice / 100).toFixed(2)}
                                    </Text>
                                )}
                            </View>

                            {Object.entries(selections).map(([groupName, selText]) => (
                                <Text key={groupName} className="text-base text-white opacity-75">
                                    <Text className="opacity-50">{groupName}{": "}</Text>
                                    {selText}
                                </Text>
                            ))}

                            {removedDefaults.length > 0 ? (
                                <Text className="text-base text-white opacity-75">
                                    <Text className="opacity-50">{"Removed: "}</Text>
                                    <Text className="line-through">
                                        {removedDefaults.map((c) => c.name).join(", ")}
                                    </Text>
                                </Text>
                            ) : null}

                            {item.comments ? (
                                <Text className="text-base text-white opacity-50 italic">{item.comments}</Text>
                            ) : null}
                        </View>
                    </Animated.View>
                </GestureDetector>
            </View>
        </View>
    );
});

const styles = StyleSheet.create({
    itemShadowWrap: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.35,
        shadowRadius: 5,
        elevation: 6,
    },
    actionsLayer: {
        ...StyleSheet.absoluteFillObject,
        flexDirection: "row",
    },
    actionGroup: {
        flex: 1,
    },
    leftActions: {
        flex: 1,
        alignSelf: "stretch",
    },
    actionButtonOuter: {
        flex: 1,
        alignSelf: "stretch",
    },
    actionButtonInner: {
        flex: 1,
    },
    removeBtn: {
        flex: 1,
        alignSelf: "stretch",
    },
});
