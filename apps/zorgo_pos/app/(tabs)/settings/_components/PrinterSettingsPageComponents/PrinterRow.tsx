import { useState, useCallback, useEffect } from "react";
import { View, Text, Switch } from "react-native";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown, Plus } from "iconoir-react-native";
import Animated from "react-native-reanimated";
import usePrinterStore from "@zorgo/native/store/PrinterStore"; // adjust path
import NumericSlider from "./NumericSlider";
import { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";
import { PrinterInfo } from "@zorgo/universal/interfaces";

type SettingConfig = {
    key: string;
    label: string;
    type: 'boolean' | 'number' | 'readonly' | 'object';
    value: any;
    min?: number;
    max?: number;
    step?: number;
    path: string[]; // path to nested property
};

export default function PrinterRow({ printer }: { printer: PrinterDevice }) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);




    const DROPDOWN_HEIGHT = Object.entries(printer.info).length * 64; // 64px per row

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
    }));



    return (
        <View className="flex flex-col">
            <View className="w-full flex flex-row h-16 border-b border-t border-white/10">
                <View className="justify-center items-center" style={{ flex: 1 }}>
                    <PrinterIcon
                        width={40}
                        height={40}
                        color={printer.info.isConnnected ? "green" : "red"}
                    />
                </View>
                <View className="justify-center" style={{ flex: 5 }}>
                    <Text className="text-white text-[24px] font-semibold">
                        {printer.name} - {printer.info.interfaceType}
                    </Text>
                </View>
                <AnimatedButton
                    className="justify-center items-center"
                    onPress={
                        printer.info.isConnnected ?
                            () => setDropdownOpen(!dropdownOpen) :
                            () => usePrinterStore.getState().connectPrinter(printer.id)
                    }
                    style={{ flex: 1 }}
                >
                    {printer.info.isConnnected ?
                        dropdownOpen ? (
                            <NavArrowUp width={32} height={32} color="white" />) :
                            (<NavArrowDown width={32} height={32} color="white" />)
                        : <Plus width={32} height={32} color="white" />
                    }

                </AnimatedButton>
            </View>

            <Animated.View style={animatedStyle} className="flex flex-col w-full bg-white/10">
                {Object.entries(printer.info).map(([key, value], index) => (
                    <View
                        key={key}
                        className={`w-full flex flex-row h-16 items-center px-4 ${index % 2 === 0 ? 'bg-white/5' : 'bg-black/5'
                            }`}
                    >
                        <View className="justify-center" style={{ flex: 2 }}>
                            <Text className="text-white text-[18px] font-semibold">
                                {key}
                            </Text>
                        </View>

                        <View className="justify-center items-end" style={{ flex: 2 }}>
                            {String(value)}
                        </View>
                    </View>
                ))}
            </Animated.View>
        </View>
    );
}