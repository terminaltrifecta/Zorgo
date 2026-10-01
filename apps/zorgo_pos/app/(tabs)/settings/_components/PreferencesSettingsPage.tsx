import { View, Text } from "react-native";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import type { PosDeviceSettings } from "@zorgo/universal/schemas/deviceSettingsSchemas";
import ListSelect from "./ListSelect";
import SwitchRow from "./SwitchRow";

const PreferencesSettingsPage = () => {
	const settings = useDeviceSettingsStore((s) => s.settings as PosDeviceSettings | null);
	const updateSettings = useDeviceSettingsStore((s) => s.updateSettings);

	return (
		<View className="flex flex-col gap-8">
			<Text className="text-4xl font-bold text-white">Preferences</Text>

			<View className="gap-3">
				<Text className="text-xl text-white opacity-75">After placing an order</Text>
				<ListSelect
					itemNames={["Home", "Menu"]}
					itemFunctions={[
						() => void updateSettings({ afterOrderDestination: "home" }),
						() => void updateSettings({ afterOrderDestination: "menu" }),
					]}
					selectedItem={settings?.afterOrderDestination === "menu" ? 1 : 0}
					selectedTerm="Selected"
				/>
			</View>

			<View className="gap-3">
				<Text className="text-xl text-white opacity-75">Order settings</Text>
				<View className="w-[500px] border-2 border-faintWhite rounded-xl bg-primaryBg overflow-hidden">
					<SwitchRow
						label="Require table for dine-in"
						value={!!settings?.requireTableForDineIn}
						onValueChange={(v) => void updateSettings({ requireTableForDineIn: v })}
					/>
				</View>
			</View>
		</View>
	);
};

export default PreferencesSettingsPage;
