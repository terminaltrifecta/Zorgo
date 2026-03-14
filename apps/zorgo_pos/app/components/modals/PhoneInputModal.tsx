import { View } from "react-native";
import { NumericInputPad } from "@zorgo/native/components";
import { CartStore } from "@zorgo/universal";
import { Customer } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { openNameInputModal } from "../ModalMounter";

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

    return (
        <View className="flex-1 justify-center items-center">
            <NumericInputPad
                type="phone"
                theme="dark"
                maxLength={10}
                onSuccess={handleSuccess}
            />
        </View>
    );
}
