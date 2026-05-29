import "../../../global.css";
import { useState, useMemo, useCallback } from "react";
import { View, Text, FlatList, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { twMerge } from "tailwind-merge";

import { InventoryStore, useLocationStore } from "@zorgo/universal";
import type { ForecastItem } from "@zorgo/universal";
import { CorrectionSheet } from "./components/CorrectionSheet";

const STATUS = {
	red: { bg: "bg-red-500/20", text: "text-red-400", label: "Low" },
	yellow: { bg: "bg-amber-500/20", text: "text-amber-400", label: "Watch" },
	green: { bg: "bg-emerald-500/20", text: "text-emerald-400", label: "OK" },
} as const;

const STATUS_ORDER: Record<ForecastItem["status"], number> = { red: 0, yellow: 1, green: 2 };

export default function InventoryScreen() {
	const [selectedItem, setSelectedItem] = useState<ForecastItem | null>(null);

	const forecast = InventoryStore((s) => s.forecast);
	const stock = InventoryStore((s) => s.stock);
	const loading = InventoryStore((s) => s.loading);
	const locationId = useLocationStore((s) => s.selectedLocation?.location_id);
	const franchiseId = useLocationStore((s) => s.franchiseId);

	const items = useMemo(() => {
		const fromForecast = forecast.filter((f) => f.referenceType === "component");
		const base =
			fromForecast.length > 0
				? fromForecast
				: stock
						.filter((s) => s.referenceType === "component")
						.map((s): ForecastItem => ({
							referenceId: s.referenceId,
							referenceType: "component",
							name: s.name,
							currentStock: s.currentQuantity,
							displayUnit: s.displayUnit ?? null,
							gramsPerUnit: null,
							hoursUntilEmpty: null,
							comfortableLevel: null,
							restockCount: 0,
							status: s.currentQuantity <= s.lowThreshold ? "red" : "green",
						}));
		return [...base].sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3));
	}, [forecast, stock]);

	const isLoading = loading && items.length === 0;

	const renderItem = useCallback(({ item }: { item: ForecastItem }) => {
		const s = STATUS[item.status] ?? STATUS.green;
		return (
			<Pressable
				className="mx-4 mb-3 flex-row items-center px-5 py-4 bg-lighterBg rounded-2xl border border-faintWhite"
				onPress={() => setSelectedItem(item)}
			>
				<View className="flex-1">
					<Text className="text-white text-lg font-semibold">{item.name}</Text>
					<Text className="text-[rgba(255,255,255,0.5)] text-sm mt-0.5">
						{formatQty(item)} · Runout {formatRunout(item.hoursUntilEmpty)}
					</Text>
				</View>
				<View className={twMerge("rounded-full px-3 py-1", s.bg)}>
					<Text className={twMerge("text-sm font-medium", s.text)}>{s.label}</Text>
				</View>
			</Pressable>
		);
	}, []);

	return (
		<SafeAreaView edges={["top"]} className="flex-1 bg-darkerBg">
			<View className="px-5 pt-4 pb-3">
				<Text className="text-white text-3xl font-bold">Components</Text>
				<Text className="text-[rgba(255,255,255,0.4)] text-sm mt-1">Tap to correct stock or mark as out</Text>
			</View>

			{isLoading ? (
				<View className="flex-1 items-center justify-center">
					<Text className="text-[rgba(255,255,255,0.5)] text-lg">Loading...</Text>
				</View>
			) : items.length === 0 ? (
				<View className="flex-1 items-center justify-center">
					<Text className="text-[rgba(255,255,255,0.5)] text-lg">No components tracked yet.</Text>
				</View>
			) : (
				<FlatList
					data={items}
					keyExtractor={(item) => `${item.referenceType}:${item.referenceId}`}
					renderItem={renderItem}
					contentContainerStyle={{ paddingTop: 4 }}
					className="flex-1"
					initialNumToRender={12}
					maxToRenderPerBatch={10}
					windowSize={11}
					removeClippedSubviews
				/>
			)}

			{selectedItem && locationId && (
				<CorrectionSheet
					item={selectedItem}
					locationId={locationId}
					franchiseId={franchiseId ?? 0}
					onClose={() => setSelectedItem(null)}
				/>
			)}
		</SafeAreaView>
	);
}

function formatQty(item: ForecastItem): string {
	const gpu = item.gramsPerUnit;
	if (gpu && gpu > 0 && item.displayUnit !== "g") {
		const val = item.currentStock / gpu;
		return `${val % 1 === 0 ? val : val.toFixed(1)} ${item.displayUnit}`;
	}
	const val = item.currentStock;
	return `${val % 1 === 0 ? val : val.toFixed(1)}g`;
}

function formatRunout(h: number | null): string {
	if (h == null) return "—";
	if (h === 0) return "Out";
	if (h < 24) return `${h.toFixed(1)}h`;
	return `${(h / 24).toFixed(1)}d`;
}
