import { Text, View } from "react-native";
import { twMerge } from "tailwind-merge";
import { useStoreStatus } from "../../../hooks/useStoreStatus";
import { openConfirmationModal } from "../../../components/ModalMounter";
import SwitchRow from "./SwitchRow";

const StoreStatusSettingsPage = () => {
	const {
		location,
		forceClosed,
		deliveryConfigured,
		deliveryPaused,
		setForceClosed,
		setDeliveryPaused,
		pending,
		error,
	} = useStoreStatus();

	const handleAcceptingChange = (accepting: boolean) => {
		if (accepting) {
			void setForceClosed(false);
			return;
		}
		openConfirmationModal({
			header: "Stop taking orders?",
			subtitle: location?.name,
			description:
				"Website and kiosk orders are blocked until you turn this back on. You can still ring up orders on this register.",
			confirm: {
				text: "Close store",
				variant: "destructive",
				dismissMode: "close",
				handle: () => void setForceClosed(true),
			},
			reject: { text: "Keep open", handle: () => {} },
			buttonLayout: "row",
		});
	};

	return (
		<View className="flex flex-col gap-8">
			<View className="gap-1">
				<Text className="text-4xl font-bold text-white">Store Status</Text>
				{!!location && (
					<Text className="text-xl text-white opacity-75">{location.name}</Text>
				)}
			</View>

			<View
				className={twMerge(
					"max-w-xl border-2 rounded-xl bg-primaryBg overflow-hidden",
					forceClosed ? "border-red-500" : "border-faintWhite",
				)}>
				<SwitchRow
					label={forceClosed ? "Closed" : "Accepting orders"}
					description={
						forceClosed
							? "Website and kiosk orders are blocked. Orders rung up here still go through."
							: "Website and kiosk orders are coming in."
					}
					value={!forceClosed}
					onValueChange={handleAcceptingChange}
					pending={pending === "force_close"}
				/>

				{deliveryConfigured && (
					<SwitchRow
						className="border-t-2 border-faintWhite"
						label={deliveryPaused ? "Delivery paused" : "Delivery"}
						description={
							deliveryPaused
								? "Delivery is hidden at checkout and on this register. Pickup is unaffected."
								: "Taking delivery orders."
						}
						value={!deliveryPaused}
						onValueChange={(on) => void setDeliveryPaused(!on)}
						pending={pending === "delivery_paused"}
					/>
				)}
			</View>

			{!!error && (
				<View className="max-w-xl bg-red-500/15 border border-red-500/30 rounded-xl px-4 py-3">
					<Text className="text-lg font-semibold text-red-400">{error}</Text>
				</View>
			)}
		</View>
	);
};

export default StoreStatusSettingsPage;
