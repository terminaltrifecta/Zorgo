import { Pressable, View } from "react-native";
import { NumericInputPad } from "@zorgo/native/components";
import { CartStore, getCustomer } from "@zorgo/universal";
import { supabase } from "@zorgo/universal/utils/supabase";
import { Customer } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { openNameInputModal } from "../ModalMounter";
import { Text } from "react-native";
import { SkipNext } from "iconoir-react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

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
		const customer = await getCustomer(input);

		if (customer) {
			CartStore.getState().setCustomer(customer);
			onComplete(customer);
			close();
		} else {
			openNameInputModal(input, onComplete);
		}
	}

	async function handleSkip() {
		const anonymous = CartStore.getState().getAnonCustomer();
		CartStore.getState().setCustomer(anonymous);
		onComplete(anonymous);
		close();
	}

	return (
		<View className="flex-1 justify-center items-center gap-4">
			<Text className="text-2xl text-white font-semibold">
				Enter Customer Phone?
			</Text>

			<NumericInputPad
				type="phone"
				theme="dark"
				maxLength={10}
				onSuccess={handleSuccess}
			/>

			<AnimatedButton
				className="rounded-xl bg-white p-4 flex-row gap-4 w-48 items-center justify-center"
				onPress={handleSkip}>
				<SkipNext color="black" strokeWidth={2} width={24} height={24} />
				<Text className="text-xl font-extrabold text-black">Skip</Text>
			</AnimatedButton>
		</View>
	);
}
