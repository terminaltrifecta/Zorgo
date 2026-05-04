import { useState, useCallback, useEffect } from "react";
import { View, Text, Switch } from "react-native";
import { Printer } from "@zorgo/native/store/PrinterUtils/types";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown, Plus } from "iconoir-react-native";
import Animated from "react-native-reanimated";
import usePrinterStore from "@zorgo/native/store/PrinterStore"; // adjust path
import NumericSlider from "./NumericSlider";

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

export default function PrinterRow({ printer }: { printer: Printer }) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);


    // Define your settings configuration
    const settings: SettingConfig[] = [
        { key: 'provider', label: 'Provider', type: 'readonly', value: printer.provider, path: ['provider'] },
        { key: 'interfaceType', label: 'Interface', type: 'readonly', value: printer.PrinterConfig.interfaceType, path: ['PrinterConfig', 'interfaceType'] },
        { key: 'connected', label: 'Connected', type: 'readonly', value: printer.PrinterConfig.connected, path: ['PrinterConfig', 'connected'] },
        { key: 'name', label: 'Name', type: 'readonly', value: printer.name, path: ['name'] },
        { key: 'acceptsAutoPrint', label: 'Auto Print', type: 'boolean', value: printer.PrinterConfig.acceptsAutoPrint, path: ['PrinterConfig', 'acceptsAutoPrint'] },
        { key: 'acceptsManualPrint', label: 'Manual Print', type: 'boolean', value: printer.PrinterConfig.acceptsManualPrint, path: ['PrinterConfig', 'acceptsManualPrint'] },
        { key: 'kitchen', label: 'Kitchen Role', type: 'boolean', value: printer.PrinterConfig.roles.kitchen, path: ['PrinterConfig', 'roles', 'kitchen'] },
        { key: 'register', label: 'Register Role', type: 'boolean', value: printer.PrinterConfig.roles.register, path: ['PrinterConfig', 'roles', 'register'] },
        { key: 'dpi', label: 'DPI', type: 'number', value: printer.PrinterConfig.profile.dpi, min: 200, max: 600, step: 100, path: ['PrinterConfig', 'profile', 'dpi'] },
        { key: 'verticleScale', label: 'Vertical Scale', type: 'number', value: printer.PrinterConfig.profile.verticleScale, min: 0.5, max: 2, step: 0.1, path: ['PrinterConfig', 'profile', 'verticleScale'] },
    ];

    const handleUpdate = useCallback(
        (path: string[], value: unknown) => {
            usePrinterStore.getState().updatePrinter(printer.id, (draft) => {
                let cur: any = draft;
                for (let i = 0; i < path.length - 1; i++) {
                    cur = cur[path[i]!];
                }
                cur[path[path.length - 1]!] = value;
            });
        },
        [printer.id],
    );


    const DROPDOWN_HEIGHT = settings.length * 64; // 64px per row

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

    const renderSettingControl = (setting: SettingConfig) => {
        switch (setting.type) {
            case 'boolean':
                return (
                    <Switch
                        value={setting.value}
                        onValueChange={(val) => handleUpdate(setting.path, val)}
                    />
                );
            case 'number':
                return (
                    <NumericSlider
                        label={setting.label}
                        unitSuffix={"inches "}
                        value={setting.value}
                        min={setting.min!}
                        max={setting.max!}
                        step={setting.step!}
                        onCommit={() => handleUpdate(setting.path, setting.value)}
                    />
                );
            case 'readonly':
                return (
                    <Text className="text-white/60 text-[18px] italic">
                        {String(setting.value)}
                    </Text>
                );
            default:
                return null;
        }
    };

    return (
        <View className="flex flex-col">
            <View className="w-full flex flex-row h-16 border-b border-t border-white/10">
                <View className="justify-center items-center" style={{ flex: 1 }}>
                    <PrinterIcon
                        width={40}
                        height={40}
                        color={printer.PrinterConfig.connected ? "green" : "red"}
                    />
                </View>
                <View className="justify-center" style={{ flex: 5 }}>
                    <Text className="text-white text-[24px] font-semibold">
                        {printer.name} - {printer.PrinterConfig.interfaceType}
                    </Text>
                </View>
                <AnimatedButton
                    className="justify-center items-center"
                    onPress={
                        printer.PrinterConfig.connected ?
                            () => setDropdownOpen(!dropdownOpen) :
                            () => handleUpdate(['PrinterConfig', 'connected'], true)
                    }
                    style={{ flex: 1 }}
                >
                    {printer.PrinterConfig.connected ?
                        dropdownOpen ? (
                            <NavArrowUp width={32} height={32} color="white" />) :
                            (<NavArrowDown width={32} height={32} color="white" />)
                        : <Plus width={32} height={32} color="white" />
                    }

                </AnimatedButton>
            </View>

            <Animated.View style={animatedStyle} className="flex flex-col w-full bg-white/10">
                {settings.map((setting, index) => (
                    <View
                        key={setting.key}
                        className={`w-full flex flex-row h-16 items-center px-4 ${index % 2 === 0 ? 'bg-white/5' : 'bg-black/5'
                            }`}
                    >
                        <View className="justify-center" style={{ flex: 2 }}>
                            <Text className="text-white text-[18px] font-semibold">
                                {setting.label}
                            </Text>
                        </View>

                        <View className="justify-center items-end" style={{ flex: 2 }}>
                            {renderSettingControl(setting)}
                        </View>
                    </View>
                ))}
            </Animated.View>
        </View>
    );
}