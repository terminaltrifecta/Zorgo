import "../../../../global.css";
import { Text, View, StyleSheet } from "react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { OrderItem, RuleSelection } from "@zorgo/universal";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Minus, Plus, Trash } from "iconoir-react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";

const LEFT_ACTION_WIDTH = 192;
const RIGHT_ACTION_WIDTH = 96;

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

    const removedDefaults = useMemo(
        () => item.components?.filter((c) => c.quantity_servings <= 0) ?? [],
        [item.components],
    );

    const selections = useMemo(() => {
        const map: Record<string, RuleSelection[]> = {};
        for (const sel of item.selections ?? []) {
            const key = sel.group_name ?? "";
            (map[key] ??= []).push(sel);
        }
        return map;
    }, [item.selections]);

    const translateX = useSharedValue(0);
    const startX = useSharedValue(0);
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
            translateX.value = Math.max(
                -RIGHT_ACTION_WIDTH,
                Math.min(LEFT_ACTION_WIDTH, next),
            );
        })
        .onEnd((e) => {
            "worklet";
            const pos = translateX.value;
            const vel = e.velocityX;
            const sx = startX.value;

            const leftOpenStart = sx >= LEFT_ACTION_WIDTH * 0.5;
            const rightOpenStart = sx <= -RIGHT_ACTION_WIDTH * 0.5;

            if (leftOpenStart) {
                if (vel > 150 || (pos >= 0 && pos < LEFT_ACTION_WIDTH * 0.45)) {
                    translateX.value = withSpring(0, SPRING);
                } else if (
                    pos < -RIGHT_ACTION_WIDTH * 0.55 ||
                    (pos < -12 && vel < -650)
                ) {
                    translateX.value = withSpring(-RIGHT_ACTION_WIDTH, SPRING);
                } else if (pos < 0) {
                    translateX.value = withSpring(0, SPRING);
                } else {
                    translateX.value = withSpring(LEFT_ACTION_WIDTH, SPRING);
                }
                return;
            }

            if (rightOpenStart) {
                if (vel < -150 || (pos <= 0 && pos > -RIGHT_ACTION_WIDTH * 0.45)) {
                    translateX.value = withSpring(0, SPRING);
                } else if (
                    pos > LEFT_ACTION_WIDTH * 0.55 ||
                    (pos > 12 && vel > 650)
                ) {
                    translateX.value = withSpring(LEFT_ACTION_WIDTH, SPRING);
                } else if (pos > 0) {
                    translateX.value = withSpring(0, SPRING);
                } else {
                    translateX.value = withSpring(-RIGHT_ACTION_WIDTH, SPRING);
                }
                return;
            }

            if (pos > LEFT_ACTION_WIDTH / 2 || vel > 500) {
                translateX.value = withSpring(LEFT_ACTION_WIDTH, SPRING);
            } else if (pos < -RIGHT_ACTION_WIDTH / 2 || vel < -500) {
                translateX.value = withSpring(-RIGHT_ACTION_WIDTH, SPRING);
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

    return (
        <View style={styles.itemShadowWrap}>
            <View style={styles.itemClip}>
                <View style={styles.actionsLayer}>
                    <View style={styles.leftActions}>
                        <AnimatedButton
                            className="flex-1 items-center justify-center bg-lighterBg"
                            style={styles.actionBtn}
                            onPress={handleDecrement}
                        >
                            <Minus {...ICON} />
                        </AnimatedButton>
                        <View style={styles.actionDivider} />
                        <AnimatedButton
                            className="flex-1 items-center justify-center bg-lighterBg"
                            style={styles.actionBtn}
                            onPress={handleIncrement}
                        >
                            <Plus {...ICON} />
                        </AnimatedButton>
                    </View>

                    <View style={{ flex: 1 }} />

                    <AnimatedButton
                        className="items-center justify-center gap-1 bg-red-600 px-2"
                        style={styles.removeBtn}
                        innerStyle={{ flex: 1 }}
                        onPress={handleRemoveWithClose}
                    >
                        <Trash {...ICON} />
                        <Text style={styles.removeBtnText}>Remove</Text>
                    </AnimatedButton>
                </View>

                <GestureDetector gesture={gesture}>
                    <Animated.View style={[styles.row, rowStyle]}>
                        <View style={styles.detailCol}>
                            <View style={styles.topLine}>
                                <Text style={styles.qtyText}>{optimisticQuantity} x</Text>
                                <Text style={styles.nameText} numberOfLines={2}>
                                    {item.name}
                                </Text>
                                {item.discount_amount ? (
                                    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                                        <Text style={styles.priceText}>
                                            ${((optimisticQuantity * item.price - item.discount_amount) / 100).toFixed(2)}
                                        </Text>
                                        <Text style={[styles.priceText, { fontSize: 11, textDecorationLine: "line-through", opacity: 0.45 }]}>
                                            ${((optimisticQuantity * item.price) / 100).toFixed(2)}
                                        </Text>
                                    </View>
                                ) : (
                                    <Text style={styles.priceText}>
                                        $
                                        {((optimisticQuantity * item.price) / 100).toFixed(2)}
                                    </Text>
                                )}
                            </View>

                            {Object.entries(selections).map(([groupName, sel]) => (
                                <Text key={groupName} style={styles.modText}>
                                    <Text style={styles.modLabel}>{groupName}{": "}</Text>
                                    {sel
                                        .flatMap((rs) => rs.selections ?? [])
                                        .map((s) =>
                                            s.quantity > 1
                                                ? `${s.quantity}x ${s.name}`
                                                : s.name,
                                        )
                                        .join(", ")}
                                </Text>
                            ))}

                            {removedDefaults.length > 0 ? (
                                <Text style={styles.modText}>
                                    <Text style={styles.modLabel}>{"Removed: "}</Text>
                                    <Text style={styles.removedItems}>
                                        {removedDefaults.map((c) => c.name).join(", ")}
                                    </Text>
                                </Text>
                            ) : null}

                            {item.comments ? (
                                <Text style={styles.commentsText}>{item.comments}</Text>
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
        marginTop: 8,
        borderRadius: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.35,
        shadowRadius: 5,
        elevation: 6,
    },
    itemClip: {
        borderRadius: 12,
        overflow: "hidden",
    },
    actionsLayer: {
        ...StyleSheet.absoluteFillObject,
        flexDirection: "row",
        alignItems: "stretch",
    },
    leftActions: {
        width: LEFT_ACTION_WIDTH,
        flexDirection: "row",
        backgroundColor: "#44444E",
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.15)",
        borderRadius: 12,
        overflow: "hidden",
    },
    actionBtn: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    actionDivider: {
        width: 1,
        backgroundColor: "rgba(255,255,255,0.15)",
    },
    removeBtn: {
        width: RIGHT_ACTION_WIDTH,
        alignSelf: "stretch",
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.15)",
        borderRadius: 12,
        overflow: "hidden",
    },
    removeBtnText: {
        color: "white",
        fontSize: 13,
        fontWeight: "600",
        textAlign: "center",
    },
    row: {
        flexDirection: "column",
        gap: 6,
        borderRadius: 12,
        backgroundColor: "#32323C",
        paddingVertical: 12,
        paddingHorizontal: 12,
        minHeight: 64,
    },
    detailCol: {
        flex: 1,
        gap: 4,
        width: "100%",
    },
    topLine: {
        flexDirection: "row",
        alignItems: "baseline",
        gap: 10,
        width: "100%",
    },
    qtyText: {
        fontSize: 20,
        lineHeight: 26,
        color: "white",
        fontWeight: "600",
        flexShrink: 0,
    },
    nameText: {
        flex: 1,
        flexShrink: 1,
        fontSize: 20,
        lineHeight: 26,
        color: "white",
        fontWeight: "600",
        minWidth: 0,
    },
    priceText: {
        fontSize: 18,
        lineHeight: 26,
        color: "white",
        fontWeight: "600",
        opacity: 0.75,
        flexShrink: 0,
        textAlign: "right",
    },
    modText: {
        fontSize: 16,
        color: "white",
        opacity: 0.75,
    },
    modLabel: {
        opacity: 0.5,
    },
    removedItems: {
        textDecorationLine: "line-through",
    },
    commentsText: {
        fontSize: 16,
        color: "white",
        opacity: 0.5,
        fontStyle: "italic",
    },
});
