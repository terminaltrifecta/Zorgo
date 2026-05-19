import { useEffect, useRef } from "react";
import {
    View,
    Text,
    Pressable,
} from "react-native";
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import Animated, {
    Easing,
    cancelAnimation,
    interpolateColor,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";

const CHIME = require("../../../assets/sounds/chime.mp3");

interface NewOrderModalProps {
    onConfirm: () => void;
    title?: string;
    flashIntervalMs?: number;
}

export default function NewOrderModal(props: NewOrderModalProps) {
    const close = useModalStore((state) => state.close);
    const soundRef = useRef<Audio.Sound | null>(null);
    const flashProgress = useSharedValue(0);

    const handleConfirm = () => {
        props.onConfirm();
        close();
    };

    useEffect(() => {
        let mounted = true;

        async function loadAndPlay() {
            try {
                await Audio.setAudioModeAsync({
                    allowsRecordingIOS: false,
                    playsInSilentModeIOS: true,
                    interruptionModeIOS: InterruptionModeIOS.DoNotMix,
                    interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
                    shouldDuckAndroid: false,
                    playThroughEarpieceAndroid: false,
                    staysActiveInBackground: false,
                });
                const { sound } = await Audio.Sound.createAsync(CHIME, { shouldPlay: true });
                if (!mounted) {
                    void sound.unloadAsync();
                    return;
                }
                soundRef.current = sound;
            } catch (e) {
                console.error("[NewOrderModal] Failed to load or play chime:", e);
            }
        }

        void loadAndPlay();

        return () => {
            mounted = false;
            void soundRef.current?.unloadAsync();
            soundRef.current = null;
        };
    }, []);

    useEffect(() => {
        const intervalMs = props.flashIntervalMs ?? 2500;
        const halfDurationMs = Math.max(500, Math.floor(intervalMs / 2));

        flashProgress.value = withRepeat(
            withTiming(1, {
                duration: halfDurationMs,
                easing: Easing.inOut(Easing.quad),
            }),
            -1,
            true,
        );

        const interval = setInterval(() => {
            void soundRef.current?.replayAsync();
        }, intervalMs);

        return () => {
            cancelAnimation(flashProgress);
            flashProgress.value = 0;
            clearInterval(interval);
        };
    }, [flashProgress, props.flashIntervalMs]);

    const animatedOverlayStyle = useAnimatedStyle(() => ({
        backgroundColor: interpolateColor(
            flashProgress.value,
            [0, 1],
            ["rgba(0,0,0,0.3)", "rgba(255,0,0,0.1)"],
        ),
    }));

    return (
        <Animated.View className="flex-1" style={animatedOverlayStyle}>
            <View
                className="absolute inset-0 items-center justify-center"
                pointerEvents="none"
            >
                <Text className="text-white text-4xl font-semibold text-center">
                    {props.title ?? "New Order"}
                </Text>
            </View>

            <View className="flex-1 justify-end p-6">
                <Pressable
                    className="rounded-xl border-2 border-faintWhite p-4 bg-primary items-center justify-center"
                    style={{ elevation: 10 }}
                    onPress={handleConfirm}
                >
                    <Text className="text-primaryText text-center text-2xl font-semibold">
                        OK
                    </Text>
                </Pressable>
            </View>
        </Animated.View>
    );
}
