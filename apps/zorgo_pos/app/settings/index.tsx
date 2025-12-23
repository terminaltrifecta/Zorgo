import React, { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
	View,
	Text,
	Pressable,
    Image
} from "react-native";
import AccountSettingsPage from "./_components/AccountSettingsPage";
import LocationSettingsPage from "./_components/LocationSettingsPage";
import PrinterSettingsPage from "./_components/PrinterSettingsPage";

type SettingsPageId = "account" | "location" | "printer";

const SETTINGS_PAGES: Array<{
	id: SettingsPageId;
	label: string;
	component: React.FC;
}> = [
	{
		id: "account",
		label: "Account",
		component: AccountSettingsPage,
	},
	{
		id: "location",
		label: "Location",
		component: LocationSettingsPage,
	},
    {
        id: "printer",
        label: "Printers",
        component: PrinterSettingsPage,
    }
];

export default function Settings() {
	const router = useRouter();
    const { page } = useLocalSearchParams<{ page?: string }>();
    
    // Validate page param
    const initialPage = SETTINGS_PAGES.some(p => p.id === page) ? (page as SettingsPageId) : "account";
    
	const [selectedId, setSelectedId] = useState<SettingsPageId>(initialPage);

    useEffect(() => {
        if (page && SETTINGS_PAGES.some(p => p.id === page)) {
            setSelectedId(page as SettingsPageId);
        }
    }, [page]);

	const ActivePage =
		SETTINGS_PAGES.find((page) => page.id === selectedId)?.component ||
		AccountSettingsPage;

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
                        {/* Using standard Image with require for local asset */}
						<Image
							className="w-full h-full"
							source={require("../../assets/images/back-icon.png")}
						/>
					</Pressable>
				</View>

				{SETTINGS_PAGES.map((page) => {
					return (
						<Pressable
							key={page.id}
							className={`w-full p-4 rounded-xl ${
								selectedId === page.id ? "bg-zirple-200" : "bg-gray-400"
							}`}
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
