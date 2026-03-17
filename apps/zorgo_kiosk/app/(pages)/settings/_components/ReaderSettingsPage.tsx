import React from "react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { View, Text, TouchableOpacity, Switch } from "react-native";
import { StripeStore as useStripeStore } from "@zorgo/native/store";
import { Reader } from "@stripe/stripe-terminal-react-native";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import { Restart, X, Xmark } from "iconoir-react-native";

const ReaderSettingsPage = () => {
	const router = useRouter();
	const terminal = useTerminal();

	if (!terminal) {
		return <View><Text>Loading Terminal...</Text></View>;
	}

	const readers = useStripeStore((state) => state.readers);
	const connectedReader = useStripeStore((state) => state.connectedReader);
	const connectToReader = useStripeStore((state) => state.connectToReader);
	const disconnectReader = useStripeStore((state) => state.disconnectReader);
	const rebootReader = useStripeStore((state) => state.rebootReader);
	const discoverReaders = useStripeStore((state) => state.discoverReaders);
	const getStripeConnectedReader = useStripeStore((state) => state.getStripeConnectedReader);
	const simulated = useStripeStore((state) => state.simulated);
	const storeState = useStripeStore((state) => state.state);
	const isLoading = storeState === "initializing" || storeState === "discovering";

	return (
		<View className="flex flex-col w-full gap-4">
			<View className="flex flex-col gap-4">
				<Text className="text-fontColor text-5xl font-bold">
					Reader Settings
				</Text>
				<Text className="text-fontColor text-2xl">
					Manage your selected/available readers.
				</Text>
			</View>



			<View className="w-full flex flex-row items-center gap-4 flex-wrap">
				<TouchableOpacity
					onPress={() => discoverReaders(terminal)}
					className={`w-64 p-4 rounded-xl ${isLoading ? 'bg-gray-300' : 'bg-gray-400'}`}
					activeOpacity={0.85}
					disabled={isLoading}
				>
					<Text className="text-white text-2xl font-bold">
						{storeState === "discovering" ? "Discovering..." : "Discover Readers"}
					</Text>
				</TouchableOpacity>

				<TouchableOpacity
					onPress={async () => {
						console.log("log info ============");
						console.log("connectedReader", connectedReader);
						console.log("simulated", simulated);
						console.log("storeState", storeState);
						console.log("getStripeConnectedReader", await getStripeConnectedReader(terminal));
						console.log("====================");
					}}
					className="w-64 p-4 rounded-xl bg-gray-400"
					activeOpacity={0.85}
				>
					<Text className="text-white text-2xl font-bold">Log Info</Text>
				</TouchableOpacity>
			</View>

			<View className="flex flex-col gap-8">
				<Text className="text-fontColor text-3xl font-bold">
					Available Readers
				</Text>
				<View className="flex flex-col gap-2 items-center justify-between">
					{readers.length > 0 ? (
						readers.map((item, index) =>
							connectedReader?.deviceType === item.deviceType ? (
								<SelectedReader
									key={"l" + index}
									reader={item}
									onDisconnect={() => disconnectReader(terminal)}
									onReboot={() => rebootReader(terminal)}
								/>
							) : (
								<ReaderComponent
									key={"s" + index}
									reader={item}
									onSelect={() => connectToReader(item, terminal)}
								/>
							)
						)
					) : (
						<Text className="text-white text-2xl font-bold">
							No readers found
						</Text>
					)}
				</View>
			</View>
		</View>
	);
};

const ReaderComponent = ({
	reader,
	onSelect,
}: {
	reader: Reader.Type;
	onSelect: () => void;
}) => {
	return (
		<TouchableOpacity
			onPress={onSelect}
			className="w-full p-4 rounded-xl bg-gray-400"
			activeOpacity={0.85}
		>
			<Text className="text-white text-2xl font-bold">{reader.deviceType}</Text>
		</TouchableOpacity>
	);
};

const SelectedReader = ({
	reader,
	onDisconnect,
	onReboot,
}: {
	reader: Reader.Type;
	onDisconnect: () => void;
	onReboot: () => void;
}) => {
	return (
		<View className="rounded-xl p-4 bg-primary w-full flex flex-row items-center justify-between">
			<View>
				{reader.batteryLevel !== undefined && reader.batteryLevel !== null && (
					<View className="flex flex-row items-center justify-between">
						<Text className="text-primaryText text-2xl font-bold">
							{(reader.batteryLevel * 100).toFixed(0)}%
						</Text>
					</View>
				)}
				<Text className="text-white text-2xl font-bold">
					{reader.deviceType}
				</Text>
			</View>

			<View className="flex flex-row items-center justify-between gap-2">
				<TouchableOpacity
					onPress={onDisconnect}
					className="w-12 h-12 justify-center items-center flex-row p-2 rounded-xl bg-white"
					activeOpacity={0.85}
				>
					<Xmark className="text-white" width={24} height={24} />
				</TouchableOpacity>

				<TouchableOpacity
					onPress={onReboot}
					className="w-12 h-12 justify-center items-center flex-row p-2 rounded-xl bg-white"
					activeOpacity={0.85}
				>
					<Restart className="text-white" strokeWidth={2} width={16} height={16} />
				</TouchableOpacity>
			</View>
		</View>
	);
};

export default ReaderSettingsPage;
