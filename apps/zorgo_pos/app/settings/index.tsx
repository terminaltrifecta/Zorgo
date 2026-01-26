import React, { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
	View,
	Text,
	Pressable,
	Image,
	StyleSheet,
	ScrollView,
} from "react-native";
import AccountSettingsPage from "./_components/AccountSettingsPage";
import LocationSettingsPage from "./_components/LocationSettingsPage";
import PrinterSettingsPage from "./_components/PrinterSettingsPage";
import ReaderSettingsPage from "./_components/ReaderSettingsPage";
import { twMerge } from "tailwind-merge";
import RevenueReportPage from "./_components/RevenueReportPage";

const WHITE = "rgb(255,255,255)";
const BLACK = "rgb(75,75,100)";
const BLACK_75 = "rgba(75,75,100,.75)";
const BLACK_50 = "rgba(75,75,100,.5)";
const BLACK_15 = "rgba(75,75,100,.15)";
const SECONDARY_BG = "rgb(235,235,235)";

type SettingsPageId = "account" | "location" | "printer" | "reader" | "revenue";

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
	},
	{
		id: "reader",
		label: "Card Reader",
		component: ReaderSettingsPage,
	},
	{
		id: "revenue",
		label: "Daily Revenue",
		component: RevenueReportPage,
	},
];

export default function Settings() {
	const router = useRouter();
	const { page } = useLocalSearchParams<{ page?: string }>();

	// Validate page param
	const initialPage = SETTINGS_PAGES.some((p) => p.id === page)
		? (page as SettingsPageId)
		: "account";

	const [selectedId, setSelectedId] = useState<SettingsPageId>(initialPage);

	useEffect(() => {
		if (page && SETTINGS_PAGES.some((p) => p.id === page)) {
			setSelectedId(page as SettingsPageId);
		}
	}, [page]);

	const ActivePage =
		SETTINGS_PAGES.find((page) => page.id === selectedId)?.component ||
		AccountSettingsPage;

	return (
		<SafeAreaView className="flex flex-row h-full bg-white">
			<View
				className="w-1/4 h-full flex flex-col gap-4 p-7"
				style={{ borderRightColor: BLACK_15, borderRightWidth: 2 }}>
				<Pressable
					className="w-11 h-11 p-2 ml-[-8px]"
					onPress={() => {
						router.dismissTo("/");
					}}>
					{/* Using standard Image with require for local asset */}
					<Image
						className="w-full h-full"
						source={require("../../assets/images/back-icon.png")}
					/>
				</Pressable>

				{SETTINGS_PAGES.map((page) => {
					return (
						<Pressable
							key={page.id}
							className={twMerge(
								`w-full p-3 px-6 rounded-2xl bg-primary`,
								selectedId === page.id ? "bg-primary" : "bg-background",
							)}
							onPress={() => {
								setSelectedId(page.id);
							}}>
							<Text
								className={twMerge(
									"text-xl font-bold text-backgroundText",
									selectedId === page.id && "text-primaryText",
								)}>
								{page.label}
							</Text>
						</Pressable>
					);
				})}
			</View>

			<ScrollView className="flex-1 h-full p-7">
				<ActivePage />
			</ScrollView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	shadow: {
		shadowColor: BLACK_50,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0,
		shadowRadius: 10,
		elevation: 10,
	},

	darkShadow: {
		shadowColor: "rgb(0,0,0)",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0,
		shadowRadius: 10,
		elevation: 10,
	},
});
