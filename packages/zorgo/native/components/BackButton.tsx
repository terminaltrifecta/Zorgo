import React from "react";
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Xmark } from "iconoir-react-native";

type BackButtonProps = {
    onPress: () => void;
};

export default function BackButton({ onPress }: BackButtonProps) {
    const router = useRouter();
    return (
        <Pressable
            className="w-12 h-12 p-2 rounded-2xl justify-center items-center"
            style={{backgroundColor:"rgb(235,235,235)"}}
            onPress={onPress}>
            <Xmark
                width={30}
                height={30}
                color={"rgb(75,75,100)"}
                strokeWidth={2.5}
            />
        </Pressable>
    )
}