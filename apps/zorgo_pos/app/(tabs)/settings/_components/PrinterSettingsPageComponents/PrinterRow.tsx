import { useState, useCallback, useEffect } from "react";
import { View, Text, Switch } from "react-native";
import { Printer } from "@zorgo/native/store/PrinterUtils/types";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown } from "iconoir-react-native";
import NumericSlider from "./NumericSlider";
import Animated from "react-native-reanimated";


export default function PrinterRow({ printer }: { printer: Printer }) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const height = useSharedValue(0);
    const opacity = useSharedValue(0);

    const provider = printer.provider
    const interfaceType = printer.PrinterConfig.interfaceType
    const connected = printer.PrinterConfig.connected
    const name = printer.name
    const profile = printer.PrinterConfig.profile
    const roles = printer.PrinterConfig.roles
    const acceptsAutoPrint = printer.PrinterConfig.acceptsAutoPrint
    const acceptsManualPrint = printer.PrinterConfig.acceptsManualPrint
    const dpi = printer.PrinterConfig.profile.dpi
    const verticleScale = printer.PrinterConfig.profile.verticleScale


    // for the dropdown

    // Define the expanded height - adjust to your actual content height
    const DROPDOWN_HEIGHT = 240;

    // Subtle spring config - lower damping = more bounce, higher stiffness = faster
    const SPRING_CONFIG = {
        damping: 25,      // Higher = less bounce (20-25 for subtle)
        stiffness: 350,   // Higher = snappier (250-350 for dropdown)
        mass: 0.8,        // Higher = slower, more weight (0.6-1.0 for dropdown)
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
        height: Math.max(0, height.value), // Clamp to never go negative
        opacity: opacity.value,
        overflow: 'hidden',
    }));

    return (
        <View className="flex flex-col">
            <View className="w-full flex flex-row h-16  border-b border-t border-white/10 ">
                <View
                    className=" justify-center items-center"
                    style={{ flex: 1 }}
                >
                    <PrinterIcon width={40} height={40} color={printer.PrinterConfig.connected ? "green" : "red"} />
                </View>
                <View
                    className=" justify-center"
                    style={{ flex: 5 }}
                >
                    <Text className="text-white text-[24px] font-semibold">
                        {printer.name} - {printer.PrinterConfig.interfaceType}
                    </Text>
                </View>
                <AnimatedButton
                    className=" justify-center items-center"
                    onPress={() => { setDropdownOpen(!dropdownOpen); }}
                    style={{ flex: 1 }}
                >
                    {dropdownOpen ? <NavArrowUp width={32} height={32} color="white" /> : <NavArrowDown width={32} height={32} color="white" />}
                </AnimatedButton>
            </View>


            {/* dropdown content */}
            <Animated.View style={animatedStyle} className=" flex flex-col w-full bg-white/10 ">



                {Object.entries({
                    provider,
                    interfaceType,
                    connected,
                    name,
                    profile,
                    roles,
                    acceptsAutoPrint,
                    acceptsManualPrint,
                }).map(([key, value], index) => (


                    <View className={` w-full flex flex-row h-16 ${index % 2 === 0 ? 'bg-white/5' : 'bg-black/5'}`}
                        key={index}

                        style={{ flex: 1 }}
                    >



                        <View className=" justify-center items-center"
                            style={{ flex: 1 }}
                        >

                            <Text className="text-white text-[18px] font-semibold text-center">
                                {key}
                            </Text>

                        </View>

                        <View className=" justify-center "
                            style={{ flex: 3 }}
                        >

                            <Text className="text-white text-[18px] italic ">

                                {value as string}
                            </Text>

                        </View>


                        <View className=" justify-center items-center"
                            style={{ flex: 1 }}
                        >

                            <Switch value={value} onValueChange={() => { console.log("value changed", value); }} />

                        </View>


                    </View>




                ))}



            </Animated.View>
        </View>
    )
}