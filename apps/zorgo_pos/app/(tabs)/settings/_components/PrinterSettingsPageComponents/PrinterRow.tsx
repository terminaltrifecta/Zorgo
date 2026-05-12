import { useState, useEffect } from "react";
import { View, Text, Switch } from "react-native";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown, Plus } from "iconoir-react-native";
import Animated from "react-native-reanimated";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import NumericSlider from "./NumericSlider";
import { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";
import { PrinterInfo, PrinterInfoProperty } from "@zorgo/universal/interfaces";

type PrinterInfoEntry = [keyof PrinterInfo, PrinterInfoProperty];

const printerInfoEntries = (info: PrinterInfo): PrinterInfoEntry[] => {
    return Object.entries(info) as PrinterInfoEntry[];
};

export default function PrinterRow({ printer }: { printer: PrinterDevice }) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);
    const updatePrinter = usePrinterStore((state) => state.updatePrinter);
    const connectPrinter = usePrinterStore((state) => state.connectPrinter);

    const DROPDOWN_HEIGHT = printerInfoEntries(printer.info).length * 64;

    const SPRING_CONFIG = {
        damping: 25,
        stiffness: 350,
        mass: 0.8,
    };

    useEffect(() => {
        if (dropdownOpen) {
            height.value = withSpring(DROPDOWN_HEIGHT, SPRING_CONFIG);
            opacity.value = withSpring(1, SPRING_CONFIG);
        } else {
            height.value = withSpring(0, SPRING_CONFIG);
            opacity.value = withSpring(0, SPRING_CONFIG);
        }
    }, [dropdownOpen]);

    const animatedStyle = useAnimatedStyle(() => ({
        height: Math.max(0, height.value),
        opacity: opacity.value,
        overflow: 'hidden',
        flexDirection: 'column',
    }));

    function onValChange(key: keyof PrinterInfo, value: PrinterInfoProperty["value"]) {
        updatePrinter(printer.id, {
            [key]: { value },
        } as Partial<PrinterInfo>);
    }

    function renderPropertyControl(key: keyof PrinterInfo, property: PrinterInfoProperty) {
        switch (property.type) {
            case "boolean":
                return (
                    <Switch
                        value={Boolean(property.value)}
                        onValueChange={(nextValue) => onValChange(key, nextValue)}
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
                        label={property.name}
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
                    <Text className="text-white/70 text-[16px]">
                        {property.value == null ? "None" : String(property.value)}
                    </Text>
                );
            case "number_array":
            case "object":
            default:
                return (
                    <Text className="text-white/70 text-[16px]">
                        {JSON.stringify(property.value)}
                    </Text>
                );
        }
    }

    async function handleActionPress() {
        if (printer.info.isConnnected.value) {
            setDropdownOpen(!dropdownOpen);
            return;
        }

        await connectPrinter(printer.id);
    }

    return (
        <View className="flex flex-col">
            <View className="w-full flex flex-row h-16 border-b border-t border-white/10">
                <View className="justify-center items-center" style={{ flex: 1 }}>
                    <PrinterIcon
                        width={40}
                        height={40}
                        color={printer.info.isConnnected.value ? "green" : "red"}
                    />
                </View>
                <View className="justify-center" style={{ flex: 5 }}>
                    <Text className="text-white text-[24px] font-semibold">
                        {printer.name} - {String(printer.info.interfaceType.value)}
                    </Text>
                </View>
                <AnimatedButton
                    className="justify-center items-center"
                    onPress={handleActionPress}
                    style={{ flex: 1 }}
                >
                    {printer.info.isConnnected.value ?
                        dropdownOpen ? (
                            <NavArrowUp width={32} height={32} color="white" />) :
                            (<NavArrowDown width={32} height={32} color="white" />)
                        : <Plus width={32} height={32} color="white" />
                    }

                </AnimatedButton>
            </View>

            <Animated.View style={animatedStyle} className="flex flex-col w-full bg-white/10"
            >
                {printerInfoEntries(printer.info).map(([key, value], index) => (
                    <View
                        key={key}
                        style={{ minHeight: 64 }}
                        className={`w-full flex flex-row items-center px-4 
                            ${index % 2 === 0 ? 'bg-white/5' : 'bg-black/5'}`}
                    >
                        <View className="justify-center" style={{ flex: 2 }}>
                            <Text className="text-white text-[18px] font-semibold">
                                {key}
                            </Text>
                        </View>

                        <View className="justify-center items-end" style={{ flex: 2 }}>
                            {renderPropertyControl(key, value)}
                        </View>
                    </View>
                ))}
            </Animated.View>
        </View>
    );
}
