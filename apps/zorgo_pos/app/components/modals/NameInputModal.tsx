import { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { CartStore } from "@zorgo/universal";
import { Customer } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

interface NameInputModalProps {
	phone: string;
	onComplete: (customer: Customer) => void;
}

export default function NameInputModal({
	phone,
	onComplete,
}: NameInputModalProps) {
	const [firstName, setFirstName] = useState("");
	const close = useModalStore((state) => state.close);
	const primaryColor = BrandingStore((state) => state.branding?.primary_color);
	const primaryText = BrandingStore((state) => state.branding?.primary_text);

	async function saveName() {
		if (firstName.length === 0) return;

		// Set customer with phone and name
		CartStore.getState().setCustomer({
			...CartStore.getState().workingOrder.customer,
			first_name: firstName,
			phone,
		});

		// Create customer in database
		const newCustomer = await CartStore.getState().createCustomer();

		if (newCustomer) {
			onComplete(newCustomer);
		} else {
			// Fallback: use the local customer data
			onComplete({
				first_name: firstName,
				last_name: "",
				phone,
			});
		}

		close();
	}

	return (
		<View className="flex-1 justify-center items-center">
			<View className="w-full max-w-md items-center">
				<Text className="text-2xl text-[rgb(75,75,100)] mb-2">
					It looks like you're new here!
				</Text>
				<Text className="text-lg text-[rgba(75,75,100,0.6)] mb-6">
					Phone: {phone.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3")}
				</Text>

				<TextInput
					placeholder="First Name"
					placeholderTextColor="rgba(75,75,100,0.4)"
					onChangeText={setFirstName}
					className="w-full px-4 py-4 border-2 rounded-[18px] border-[rgba(75,75,100,0.15)] text-2xl text-[rgb(75,75,100)]"
					autoFocus
				/>

				<Pressable
					className={twMerge(
						"w-full p-4 mt-4 rounded-xl",
						firstName.length === 0 ? "opacity-50" : "",
					)}
					style={
						firstName.length === 0
							? undefined
							: { backgroundColor: primaryColor }
					}
					onPress={saveName}
					disabled={firstName.length === 0}>
					<Text
						className={twMerge(
							"text-center text-xl font-semibold",
							firstName.length === 0 ? "text-gray-500" : "",
						)}
						style={
							firstName.length === 0
								? undefined
								: { color: primaryText }
						}>
						Save Customer
					</Text>
				</Pressable>
			</View>
		</View>
	);
}
