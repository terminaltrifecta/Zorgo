import { Pressable, View } from "react-native";
import { NumericInputPad } from "@zorgo/native/components";
import { CartStore } from "@zorgo/universal";
import { Customer } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { openNameInputModal } from "../ModalMounter";
import { Text } from "react-native";

import { SkipNext } from "iconoir-react-native";
interface PhoneInputModalProps {
    onComplete: (customer: Customer) => void;
    onClose?: () => void; // For forced modal - proceed to payment on close
}

export default function PhoneInputModal({
    onComplete,
    onClose,
}: PhoneInputModalProps) {
    const close = useModalStore((state) => state.close);

    async function handleSuccess(input: string) {
        const phone = input;
        const customer = await CartStore.getState().getCustomer(phone);

        if (customer) {
            // Customer found - set it and complete
            CartStore.getState().setCustomer(customer);
            onComplete(customer);
            close();
        } else {
            // Customer not found - open name input modal
            // Pass the phone and onComplete through to the name modal
            openNameInputModal(phone, onComplete);
        }
    }

    async function handleSkip() {
        const anonymous = CartStore.getState().getAnonCustomer();
        CartStore.getState().setCustomer(anonymous);
        onComplete(anonymous);
        close();
    }

    return (
        <View className="flex-1 justify-center items-center gap-2">
            <Text className="text-2xl text-white font-semibold">
                Enter Customer Phone?
            </Text>

            <NumericInputPad
                type="phone"
                theme="dark"
                maxLength={10}
                onSuccess={handleSuccess}
            />

            <Pressable
                onPress={handleSkip}
                className="p-4 items-center justify-center opacity-75 flex-row gap-2"
            >
                <Text className="text-2xl text-white font-semibold">
                    Skip this step
                </Text>
                <SkipNext color="white" strokeWidth={2} width={24} height={24} />

            </Pressable>
        </View>
    );
}
