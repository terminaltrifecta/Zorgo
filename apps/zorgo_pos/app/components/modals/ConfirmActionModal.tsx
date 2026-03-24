import { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    TouchableOpacity,
    Modal,
} from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

import { twMerge } from "tailwind-merge";
import { Check } from "iconoir-react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

interface ConfirmActionModalProps {
    onConfirm: () => void;
    title: string;
    open: boolean;
    setOpen: (open: boolean) => void;
}

export default function ConfirmActionModal(props: ConfirmActionModalProps) {
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    return (
        <Modal
            visible={props.open}
            transparent={true}
            animationType="none"
            onRequestClose={() => props.setOpen(false)}
        >
            <TouchableOpacity
                className="flex-1 bg-[rgba(0,0,0,0.3)] justify-center items-center"
                activeOpacity={1}
                onPress={() => props.setOpen(false)}
            >
                <View
                    className="bg-primaryBg rounded-3xl border-2 border-faintWhite w-1/3 overflow-hidden"
                    style={{ elevation: 10 }}
                >
                    <View className="p-4">
                        <Text className="text-white text-2xl p-4 text-center">
                            {props.title}
                        </Text>
                    </View>

                    <View className="bg-lighterBg flex-row gap-3 p-3">
                        <Pressable
                            className="flex-1 rounded-xl border-2 border-faintWhite p-3"
                            onPress={() => props.setOpen(false)}
                        >
                            <Text className="text-white text-center text-xl font-semibold">
                                Cancel
                            </Text>
                        </Pressable>
                        <Pressable
                            className="flex-1 rounded-xl border-2 border-faintWhite p-3"
                            style={{ elevation: 10, backgroundColor: primaryColor }}
                            onPress={props.onConfirm}
                        >
                            <Text
                                className="text-center text-xl font-semibold"
                                style={{ color: primaryText }}
                            >
                                Confirm
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </TouchableOpacity>
        </Modal>
    );
}
