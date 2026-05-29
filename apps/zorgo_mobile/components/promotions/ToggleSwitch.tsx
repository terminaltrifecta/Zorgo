import { Pressable, View } from "react-native";

interface ToggleSwitchProps {
    value: boolean;
    onChange: (value: boolean) => void;
}

export default function ToggleSwitch({ value, onChange }: ToggleSwitchProps) {
    return (
        <Pressable
            onPress={() => onChange(!value)}
            className={`h-7 w-12 flex-row items-center rounded-full border border-white/10 p-0.5 ${
                value ? "bg-white/20" : "bg-lighterBg/60"
            }`}
        >
            <View
                className={`h-5 w-5 rounded-full ${
                    value ? "ml-auto bg-white" : "bg-white/60"
                }`}
            />
        </Pressable>
    );
}
