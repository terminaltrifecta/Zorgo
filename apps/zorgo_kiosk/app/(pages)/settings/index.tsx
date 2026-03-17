import React from "react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import {
	View,
	StyleSheet,
	TouchableOpacity,
	ScrollView,
	Text,
	Pressable,
} from "react-native";
import ReaderSettingsPage from "./_components/ReaderSettingsPage";
import AccountSettingsPage from "./_components/AccountSettingsPage";
import LocationSettingsPage from "./_components/LocationSettingsPage";
import { twMerge } from "tailwind-merge";
import { NavArrowLeft } from "iconoir-react-native";

type SettingsPageId = "terminal" | "account" | "location";

const SETTINGS_PAGES: Array<{
	id: SettingsPageId;
	label: string;
	icon: string;
	component: React.FC;
}> = [
	{
		id: "terminal",
		label: "Reader",
		icon: "bluetooth",
		component: ReaderSettingsPage,
	},
	{
		id: "account",
		label: "Account",
		icon: "person-circle",
		component: AccountSettingsPage,
	},
	{
		id: "location",
		label: "Location",
		icon: "business",
		component: LocationSettingsPage,
	},
];

export default function Settings() {
	const router = useRouter();
	const [selectedId, setSelectedId] =
		React.useState<SettingsPageId>("terminal");

	const ActivePage =
		SETTINGS_PAGES.find((page) => page.id === selectedId)?.component ||
		ReaderSettingsPage;

	return (
		<SafeAreaView className="p-12 gap-8 flex flex-row h-full bg-white">
			<View className="w-1/3 h-full flex flex-col gap-4">
				<View className="flex flex-row gap-8 items-center mb-12">
					<Pressable
						className="w-12 h-12 p-2 rounded-xl bg-gray-400"
						onPress={() => {
							router.dismissTo("/");
						}}
					>
						<NavArrowLeft width={30} height={30} color="black"  strokeWidth={3} />
					</Pressable>
				</View>

				{SETTINGS_PAGES.map((page) => {
					return (
						<Pressable
							key={page.id}
							className={twMerge(
								"w-full p-4 rounded-xl bg-gray-400",
								selectedId === page.id && "bg-primary"
							)}
							onPress={() => {
								setSelectedId(page.id);
							}}
						>
							<Text className="text-white text-2xl font-bold">
								{page.label}
							</Text>
						</Pressable>
					);
				})}
			</View>

			<View className="w-2/3 h-full">
				<ActivePage />
			</View>
		</SafeAreaView>
	);
}
