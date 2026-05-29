import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { StripeStore as useStripeStore } from "@zorgo/native/store";
import { Reader } from "@stripe/stripe-terminal-react-native";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import { Restart, Xmark, CreditCard } from "iconoir-react-native";
import { openConfirmationModal } from "../../../components/ModalMounter";

const ReaderSettingsPage = () => {
	const terminal = useTerminal();

	const readers = useStripeStore((state) => state.readers);
	const connectedReader = useStripeStore((state) => state.connectedReader);
	const connectToReader = useStripeStore((state) => state.connectToReader);
	const disconnectReader = useStripeStore((state) => state.disconnectReader);
	const rebootReader = useStripeStore((state) => state.rebootReader);
	const discoverReaders = useStripeStore((state) => state.discoverReaders);
	const isConnecting = useStripeStore((state) => state.isConnecting);

	const isDiscovering =
		useStripeStore((state) => state.state) === "discovering";

	if (!terminal) {
		return (
			<View className="flex-1 justify-center items-center">
				<Text className="text-white/40 text-xl">Loading Terminal...</Text>
			</View>
		);
	}

	return (
		<View className="flex-1 gap-5 p-5">
			{/* Header */}
			<View className="w-full flex-row items-start justify-between gap-4">
				<View className="flex-1 justify-center">
					<Text className="text-white text-4xl font-semibold">Card Reader</Text>
					<Text className="text-white/50 text-lg mt-1">
						Manage your card reader connection
					</Text>
				</View>
				<TouchableOpacity
					onPress={() =>
						discoverReaders(terminal, {
							initiatedByUser: true,
							source: "reader_settings_page",
						})
					}
					className={`rounded-xl px-4 py-3 items-center justify-center mt-1 bg-white/8 border-2 border-white/20 ${isDiscovering ? "opacity-50" : ""}`}
					activeOpacity={0.75}
					disabled={isDiscovering}>
					<Text className="text-white font-bold">
						{isDiscovering ? "Discovering..." : "Discover Readers"}
					</Text>
				</TouchableOpacity>
			</View>

			{/* Connected reader */}
		{connectedReader ? (
			<ConnectedReaderHero
				reader={connectedReader}
				onDisconnect={() => {
					openConfirmationModal({
						header: "Disconnect reader?",
						description: "This will disable card payments until reconnected.",
						confirm: { handle: () => disconnectReader(terminal), text: "Disconnect", variant: "destructive", dismissMode: "close" },
						reject: { handle: () => {}, text: "Cancel", dismissMode: "close" },
					});
				}}
				onReboot={() => rebootReader(terminal)}
			/>
			) : (
				<View className="w-full rounded-2xl p-6 flex-row items-center gap-4 bg-white/[2%] border-[1.5px] border-white/10 border-dashed">
					<View className="w-12 h-12 rounded-xl items-center justify-center bg-white/5">
						<CreditCard
							width={22}
							height={22}
							color="rgba(255,255,255,0.2)"
							strokeWidth={2}
						/>
					</View>
					<View>
						<Text className="text-white/30 text-base font-medium">
							No reader connected
						</Text>
						<Text className="text-white/20 text-sm mt-0.5">
							Tap "Discover Readers" to find a reader on your network.
						</Text>
					</View>
				</View>
			)}

			{/* Available readers */}
			<View
				className="w-full bg-darkerBg rounded-2xl overflow-hidden border-2 border-white/10"
				style={{ elevation: 10 }}>
				<View className="p-5 bg-lighterBg">
					<Text className="text-white text-xl font-semibold">
						Available Readers
					</Text>
					<Text className="text-white/50 text-sm mt-0.5">
						{readers.length} {readers.length === 1 ? "reader" : "readers"} found
					</Text>
				</View>
				{readers.length > 0 ? (
					readers
						.filter((r) => r.serialNumber !== connectedReader?.serialNumber)
						.map((reader, index) => (
							<AvailableReaderRow
								key={reader.serialNumber ?? index}
								reader={reader}
								onSelect={() => connectToReader(reader, terminal)}
								isConnecting={isConnecting}
							/>
						))
				) : (
					<View className="px-5 py-6 border-t-2 border-white/10">
						<Text className="text-white/30 text-base">
							No readers found. Tap "Discover Readers" to search.
						</Text>
					</View>
				)}
			</View>
		</View>
	);
};

const ConnectedReaderHero = ({
	reader,
	onDisconnect,
	onReboot,
}: {
	reader: Reader.Type;
	onDisconnect: () => void;
	onReboot: () => void;
}) => {
	const updateProgress = useStripeStore((state) => state.updateProgress);

	return (
		<View className="w-full rounded-2xl p-5 flex-row items-center gap-4 bg-primary">
			<View className="w-14 h-14 rounded-2xl items-center justify-center bg-white/15">
				<CreditCard width={26} height={26} color="white" strokeWidth={2} />
			</View>

			<View className="flex-1">
				<Text className="text-primaryText text-xl font-bold">
					{reader.deviceType || "Unknown Device"}
				</Text>
				<View className="flex-row items-center gap-2 mt-1 flex-wrap">
					{reader.serialNumber ? (
						<Text className="text-primaryText opacity-60 text-sm">
							SN: {reader.serialNumber}
						</Text>
					) : null}
					{reader.batteryLevel != null ? (
						<Text className="text-primaryText opacity-60 text-sm">
							· {(reader.batteryLevel * 100).toFixed(0)}% battery
						</Text>
					) : null}
					{updateProgress != null && updateProgress > 0 ? (
						<Text className="text-primaryText opacity-75 text-sm">
							· Update: {(updateProgress * 100).toFixed(0)}% complete
						</Text>
					) : null}
				</View>
			</View>

			<View className="flex-row items-center gap-2">
				<TouchableOpacity
					onPress={onReboot}
					className="w-11 h-11 justify-center items-center rounded-xl bg-white/15"
					activeOpacity={0.75}>
					<Restart color="white" strokeWidth={2} width={20} height={20} />
				</TouchableOpacity>
				<TouchableOpacity
					onPress={onDisconnect}
					className="w-11 h-11 justify-center items-center rounded-xl bg-black/15"
					activeOpacity={0.75}>
					<Xmark color="white" width={22} height={22} strokeWidth={2} />
				</TouchableOpacity>
			</View>
		</View>
	);
};

const AvailableReaderRow = ({
	reader,
	onSelect,
	isConnecting,
}: {
	reader: Reader.Type;
	onSelect: () => void;
	isConnecting: boolean;
}) => (
	<TouchableOpacity
		onPress={onSelect}
		disabled={isConnecting}
		className={`w-full flex-row items-center gap-4 px-5 py-4 border-t-2 border-white/10 ${isConnecting ? "opacity-50" : ""}`}
		activeOpacity={0.75}>
		<View className="w-11 h-11 rounded-full items-center justify-center bg-white/6">
			<CreditCard
				width={20}
				height={20}
				color="rgba(255,255,255,0.3)"
				strokeWidth={2}
			/>
		</View>
		<View className="flex-1">
			<Text className="text-white text-base font-semibold">
				{reader.deviceType || "Unknown Device"}
			</Text>
			{reader.serialNumber ? (
				<Text className="text-white/40 text-sm mt-0.5">
					SN: {reader.serialNumber}
				</Text>
			) : null}
		</View>
		<View className="px-4 py-2 rounded-lg bg-primary">
			<Text className="text-primaryText font-bold text-sm">Connect</Text>
		</View>
	</TouchableOpacity>
);

export default ReaderSettingsPage;
