import { useState, useEffect, useCallback, useMemo } from "react";
import { View, Text, Switch, Pressable } from "react-native";
import Animated, {
    useSharedValue,
    withSpring,
    useAnimatedStyle,
} from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown, Plus, Undo, Xmark } from "iconoir-react-native";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import NumericSlider from "./NumericSlider";
import { createDefaultPrinterInfo, Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";
import { PrinterInfo, PrinterInfoProperty } from "@zorgo/universal/interfaces";
import { MenuStore } from "@zorgo/universal";

type PrinterInfoEntry = [keyof PrinterInfo, PrinterInfoProperty];

const BASE_ROW_HEIGHT = 72;
const NUMBER_ROW_HEIGHT = 120;
const CATEGORY_CHIP_ROW_HEIGHT = 44;
const CATEGORY_ROW_PADDING = 64;
const DISCONNECT_ROW_HEIGHT = 72;

// These fields are managed by the system, not the user — no reset button.
const NON_RESETTABLE_KEYS = new Set<keyof PrinterInfo>([
    "isConnnected", "interfaceType", "model", "status", "error",
]);

const SPRING_CONFIG = {
    damping: 25,
    stiffness: 350,
    mass: 0.8,
};

function getPropertyRowHeight(property: PrinterInfoProperty, numCategories: number): number {
    if (property.type === "number") return NUMBER_ROW_HEIGHT;
    if (property.type === "number_array") {
        return CATEGORY_ROW_PADDING + Math.ceil(numCategories / 3) * CATEGORY_CHIP_ROW_HEIGHT;
    }
    return BASE_ROW_HEIGHT;
}

const printerInfoEntries = (info: PrinterInfo): PrinterInfoEntry[] => {
    return Object.entries(info) as PrinterInfoEntry[];
};

function ResetButton({ onPress }: { onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => ({
                opacity: pressed ? 0.5 : 1,
                width: 26,
                height: 26,
                borderRadius: 6,
                backgroundColor: "rgba(255,255,255,0.07)",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.12)",
            })}
        >
            <Undo width={13} height={13} color="rgba(255,255,255,0.45)" strokeWidth={2} />
        </Pressable>
    );
}

export default function PrinterRow({ printer }: { printer: PrinterDevice }) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);
    const updatePrinter = usePrinterStore((state) => state.updatePrinter);
    const connectPrinter = usePrinterStore((state) => state.connectPrinter);
    const disconnectPrinter = usePrinterStore((state) => state.disconnectPrinter);
    const categories = MenuStore((state) => state.categories);

    const entries = printerInfoEntries(printer.info);
    const modelName = printer.info.model.value ? String(printer.info.model.value) : undefined;
    const defaults = useMemo(() => createDefaultPrinterInfo(modelName), [modelName]);
    function resetField(key: keyof PrinterInfo) { onValChange(key, defaults[key].value); }

    const DROPDOWN_HEIGHT = entries.reduce(
        (acc, [, property]) => acc + getPropertyRowHeight(property, categories.length),
        0
    ) + DISCONNECT_ROW_HEIGHT;

    useEffect(() => {
        if (dropdownOpen) {
            height.value = withSpring(DROPDOWN_HEIGHT, SPRING_CONFIG);
            opacity.value = withSpring(1, SPRING_CONFIG);
        } else {
            height.value = withSpring(0, SPRING_CONFIG);
            opacity.value = withSpring(0, SPRING_CONFIG);
        }
    }, [DROPDOWN_HEIGHT, dropdownOpen, height, opacity]);

    const animatedStyle = useAnimatedStyle(() => ({
        height: Math.max(0, height.value),
        opacity: opacity.value,
        overflow: "hidden",
        flexDirection: "column",
    }));

    function onValChange(key: keyof PrinterInfo, value: PrinterInfoProperty["value"]) {
        updatePrinter(printer.id, {
            [key]: { value },
        } as Partial<PrinterInfo>);
    }

    function toggleCategoryId(key: keyof PrinterInfo, categoryId: number) {
        const current: number[] = (printer.info[key]?.value as number[]) ?? [];
        const next = current.includes(categoryId)
            ? current.filter((id) => id !== categoryId)
            : [...current, categoryId];
        onValChange(key, next);
    }

    function renderPropertyControl(key: keyof PrinterInfo, property: PrinterInfoProperty) {
        switch (property.type) {
            case "boolean":
                return (
                    <Switch
                        value={Boolean(property.value)}
                        onValueChange={(nextValue) => onValChange(key, nextValue)}
                        trackColor={{
                            false: "rgba(255,255,255,0.18)",
                            true: "rgba(196,181,253,0.55)",
                        }}
                        thumbColor={property.value ? "rgb(167,139,250)" : "rgb(229,229,229)"}
                    />
                );
            case "number":
                if (
                    typeof property.value !== "number" ||
                    typeof property.min !== "number" ||
                    typeof property.max !== "number" ||
                    typeof property.step !== "number"
                ) {
                    return <Text className="text-white/60">Invalid config</Text>;
                }
                return (
                    <NumericSlider
                        label=""
                        min={property.min}
                        max={property.max}
                        step={property.step}
                        value={property.value}
                        onCommit={(nextValue) => onValChange(key, nextValue)}
                        unitSuffix=""
                    />
                );
            case "readonly":
                return (
                    <Text className="text-white/60 text-lg" numberOfLines={1}>
                        {property.value == null ? "—" : String(property.value)}
                    </Text>
                );
            case "number_array":
            case "object":
            default:
                return null;
        }
    }

    async function handleActionPress() {
        if (printer.info.isConnnected.value) {
            setDropdownOpen(!dropdownOpen);
            return;
        }
        await connectPrinter(printer.id);
    }

    const isConnected = Boolean(printer.info.isConnnected.value);

    return (
        <View className="flex flex-col">
            {/* Printer header row */}
            <View className="w-full flex-row min-h-[72px] border-t-2 border-[rgba(255,255,255,0.1)] px-5 py-3">
                <View className="justify-center items-center pr-4">
                    <View className="h-12 w-12 rounded-full bg-white/10 items-center justify-center">
                        <PrinterIcon
                            width={28}
                            height={28}
                            strokeWidth={2}
                            color={isConnected ? "rgb(52,211,153)" : "rgba(255,255,255,0.45)"}
                        />
                    </View>
                </View>
                <View className="justify-center flex-1">
                    <Text className="text-white text-xl font-semibold">
                        {printer.name}
                    </Text>
                    <Text className="text-white/50 text-base">
                        {String(printer.info.interfaceType.value)}
                    </Text>
                </View>
                <AnimatedButton
                    className="justify-center items-center rounded-full"
                    onPress={handleActionPress}
                    innerStyle={{
                        backgroundColor: isConnected
                            ? "rgba(255,255,255,0.08)"
                            : "rgba(196,181,253,0.15)",
                        borderWidth: 2,
                        borderColor: isConnected
                            ? "rgba(255,255,255,0.16)"
                            : "rgba(196,181,253,0.45)",
                    }}
                    style={{ width: 48, height: 48 }}
                >
                    {isConnected
                        ? dropdownOpen
                            ? <NavArrowUp width={24} height={24} color="white" />
                            : <NavArrowDown width={24} height={24} color="white" />
                        : <Plus width={24} height={24} color="rgb(196,181,253)" />
                    }
                </AnimatedButton>
            </View>

            {/* Expandable settings panel */}
            <Animated.View style={animatedStyle} className="flex flex-col w-full bg-darkerBg">
                {entries.map(([key, value], index) => {
                    const rowBg = index % 2 === 0 ? "bg-white/[0.03]" : "bg-transparent";
                    const borderTop = "border-t border-[rgba(255,255,255,0.08)]";

                    // Category ID multi-select chips
                    if (value.type === "number_array") {
                        const selectedIds: number[] = (value.value as number[]) ?? [];
                        const allAccepted = selectedIds.length === 0;

                        return (
                            <View
                                key={key}
                                style={{ minHeight: getPropertyRowHeight(value, categories.length) }}
                                className={`w-full px-5 py-4 ${borderTop} ${rowBg}`}
                            >
                                <View className="flex-row items-center justify-between mb-3">
                                    <View className="flex-row items-center gap-2 flex-1">
                                        <Text className="text-white text-lg font-semibold">
                                            {value.name || key}
                                        </Text>
                                        <ResetButton onPress={() => resetField(key)} />
                                    </View>
                                    <Text className="text-white/40 text-sm">
                                        {allAccepted ? "All accepted" : `${selectedIds.length} selected`}
                                    </Text>
                                </View>
                                {categories.length === 0 ? (
                                    <Text className="text-white/40 text-base">No categories loaded</Text>
                                ) : (
                                    <View className="flex-row flex-wrap gap-2">
                                        {categories.map((cat) => {
                                            const isActive = !allAccepted && selectedIds.includes(cat.category_id);
                                            return (
                                                <Pressable
                                                    key={cat.category_id}
                                                    onPress={() => toggleCategoryId(key, cat.category_id)}
                                                    style={({ pressed }) => ({
                                                        opacity: pressed ? 0.7 : 1,
                                                        backgroundColor: isActive
                                                            ? "rgba(167,139,250,0.2)"
                                                            : "rgba(255,255,255,0.07)",
                                                        borderWidth: 1.5,
                                                        borderColor: isActive
                                                            ? "rgba(167,139,250,0.65)"
                                                            : "rgba(255,255,255,0.14)",
                                                        borderRadius: 8,
                                                        paddingHorizontal: 12,
                                                        paddingVertical: 7,
                                                    })}
                                                >
                                                    <Text
                                                        style={{
                                                            color: isActive
                                                                ? "rgb(196,181,253)"
                                                                : "rgba(255,255,255,0.55)",
                                                            fontSize: 14,
                                                            fontWeight: isActive ? "600" : "400",
                                                        }}
                                                    >
                                                        {cat.name}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                )}
                            </View>
                        );
                    }

                    // Number slider — full-width column layout
                    if (value.type === "number") {
                        if (
                            typeof value.value !== "number" ||
                            typeof value.min !== "number" ||
                            typeof value.max !== "number" ||
                            typeof value.step !== "number"
                        ) {
                            return (
                                <View
                                    key={key}
                                    style={{ minHeight: BASE_ROW_HEIGHT }}
                                    className={`w-full flex-row items-center px-5 ${borderTop} ${rowBg}`}
                                >
                                    <Text className="text-white text-lg font-semibold flex-1 pr-4">
                                        {value.name || key}
                                    </Text>
                                    <Text className="text-white/60">Invalid config</Text>
                                </View>
                            );
                        }

                        const canReset = !NON_RESETTABLE_KEYS.has(key);
                        return (
                            <View
                                key={key}
                                style={{ minHeight: NUMBER_ROW_HEIGHT }}
                                className={`w-full px-5 py-4 ${borderTop} ${rowBg}`}
                            >
                                <View className="flex-row items-center justify-between mb-1">
                                    <Text className="text-white text-lg font-semibold">
                                        {value.name || key}
                                    </Text>
                                    {canReset && (
                                        <ResetButton onPress={() => resetField(key)} />
                                    )}
                                </View>
                                <NumericSlider
                                    label=""
                                    min={value.min}
                                    max={value.max}
                                    step={value.step}
                                    value={value.value}
                                    onCommit={(nextValue) => onValChange(key, nextValue)}
                                    unitSuffix=""
                                />
                            </View>
                        );
                    }

                    // Boolean — label area is tappable; Switch handles its own touch to avoid double-fire
                    if (value.type === "boolean") {
                        const canReset = !NON_RESETTABLE_KEYS.has(key);
                        return (
                            <View
                                key={key}
                                style={{ minHeight: BASE_ROW_HEIGHT }}
                                className={`w-full flex-row items-center px-5 ${borderTop} ${rowBg}`}
                            >
                                <Pressable
                                    onPress={() => onValChange(key, !value.value)}
                                    className="justify-center flex-1 pr-4"
                                >
                                    <Text className="text-white text-lg font-semibold">
                                        {value.name || key}
                                    </Text>
                                </Pressable>
                                <View className="flex-row items-center gap-3">
                                    {canReset && (
                                        <ResetButton onPress={() => resetField(key)} />
                                    )}
                                    <Switch
                                        value={Boolean(value.value)}
                                        onValueChange={(nextValue) => onValChange(key, nextValue)}
                                        trackColor={{
                                            false: "rgba(255,255,255,0.18)",
                                            true: "rgba(196,181,253,0.55)",
                                        }}
                                        thumbColor={value.value ? "rgb(167,139,250)" : "rgb(229,229,229)"}
                                    />
                                </View>
                            </View>
                        );
                    }

                    // Readonly / other
                    return (
                        <View
                            key={key}
                            style={{ minHeight: BASE_ROW_HEIGHT }}
                            className={`w-full flex-row items-center px-5 ${borderTop} ${rowBg}`}
                        >
                            <View className="justify-center flex-1 pr-4">
                                <Text className="text-white text-lg font-semibold">
                                    {value.name || key}
                                </Text>
                            </View>
                            <View className="justify-center items-end flex-1">
                                {renderPropertyControl(key, value)}
                            </View>
                        </View>
                    );
                })}

                {/* Disconnect button */}
                <Pressable
                    onPress={() => void disconnectPrinter(printer.id)}
                    style={({ pressed }) => ({
                        opacity: pressed ? 0.65 : 1,
                        minHeight: DISCONNECT_ROW_HEIGHT,
                    })}
                    className="w-full flex-row items-center px-5 py-3 border-t-2 border-[rgba(255,255,255,0.1)] gap-3"
                >
                    <View
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            backgroundColor: "rgba(248,113,113,0.12)",
                            alignItems: "center",
                            justifyContent: "center",
                            borderWidth: 1,
                            borderColor: "rgba(248,113,113,0.25)",
                        }}
                    >
                        <Xmark width={18} height={18} color="rgb(248,113,113)" strokeWidth={2} />
                    </View>
                    <Text className="text-red-400 text-lg font-semibold">
                        Disconnect
                    </Text>
                </Pressable>
            </Animated.View>
        </View>
    );
}
