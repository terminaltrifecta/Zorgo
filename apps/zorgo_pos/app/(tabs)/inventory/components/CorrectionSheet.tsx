import { useState, useCallback } from "react";
import {
	Modal,
	View,
	Text,
	TextInput,
	TouchableOpacity,
	KeyboardAvoidingView,
	Platform,
	ActivityIndicator,
	Pressable,
} from "react-native";
import { Xmark } from "iconoir-react-native";
import { twMerge } from "tailwind-merge";

import { InventoryStore } from "@zorgo/universal";
import type { ForecastItem } from "@zorgo/universal/store/InventoryStore";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

type Mode = "menu" | "restock" | "correct" | "out";

interface CorrectionSheetProps {
	item: ForecastItem;
	locationId: number;
	franchiseId: number;
	onClose: () => void;
}

export function CorrectionSheet({ item, locationId, franchiseId, onClose }: CorrectionSheetProps) {
	const [mode, setMode] = useState<Mode>("menu");
	const [amount, setAmount] = useState("");
	const [notes, setNotes] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const primaryColor = BrandingStore((state) => state.branding?.primary_color);

	const gpu = item.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && item.displayUnit !== "g";
	const displayUnit = hasConversion ? item.displayUnit ?? "g" : "g";

	const toGrams = useCallback((val: number) => {
		if (hasConversion && gpu) return val * gpu;
		return val;
	}, [hasConversion, gpu]);

	const handleSubmit = async () => {
		if (mode === "out") {
			setSubmitting(true);
			setError(null);
			const result = await InventoryStore.getState().submitCorrection({
				locationId, franchiseId,
				referenceType: item.referenceType,
				referenceId: item.referenceId,
				referenceName: item.name,
				newStockLevel: 0,
				displayUnit: item.displayUnit ?? undefined,
				notes: "Marked as out (POS)",
			});
			setSubmitting(false);
			if (!result) { setError("Failed to save."); return; }
			await InventoryStore.getState().fetchForecast(locationId);
			onClose();
			return;
		}

		const rawInput = parseFloat(amount);
		if (isNaN(rawInput) || rawInput < 0) { setError("Enter a valid number."); return; }
		setSubmitting(true);
		setError(null);

		const store = InventoryStore.getState();
		let result;
		if (mode === "correct") {
			result = await store.submitCorrection({
				locationId, franchiseId,
				referenceType: item.referenceType,
				referenceId: item.referenceId,
				referenceName: item.name,
				newStockLevel: toGrams(rawInput),
				displayUnit: item.displayUnit ?? undefined,
				notes: notes || undefined,
			});
		} else {
			result = await store.submitTransaction({
				locationId, franchiseId,
				referenceType: item.referenceType,
				referenceId: item.referenceId,
				referenceName: item.name,
				transactionType: mode === "restock" ? "manual_restock" : "manual_correction",
				quantityChange: toGrams(rawInput),
				displayUnit: item.displayUnit ?? undefined,
				notes: notes || undefined,
			});
		}

		setSubmitting(false);
		if (!result) { setError("Failed to save."); return; }
		await store.fetchForecast(locationId);
		onClose();
	};

	const formatQty = () => {
		if (hasConversion && gpu) {
			const val = item.currentStock / gpu;
			return `${val % 1 === 0 ? val : val.toFixed(1)} ${displayUnit}`;
		}
		return `${item.currentStock % 1 === 0 ? item.currentStock : item.currentStock.toFixed(1)}g`;
	};

	return (
		<Modal visible transparent animationType="fade">
			<KeyboardAvoidingView
				behavior={Platform.OS === "ios" ? "padding" : "height"}
				className="flex-1 justify-end"
				style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
			>
				<Pressable className="flex-1" onPress={onClose} />

				<View className="rounded-t-3xl p-6 gap-4" style={{ backgroundColor: "#2a2a34" }}>
					<View className="flex-row justify-between items-center">
						<View>
							<Text className="text-white text-2xl font-bold">{item.name}</Text>
							<Text className="text-[rgba(255,255,255,0.5)] text-base mt-1">
								Current: {formatQty()}
							</Text>
						</View>
						<TouchableOpacity onPress={onClose}>
							<Xmark color="white" width={24} height={24} />
						</TouchableOpacity>
					</View>

					{mode === "menu" ? (
						<View className="gap-3">
							<TouchableOpacity
								className="bg-lighterBg rounded-xl p-4 border border-faintWhite"
								onPress={() => setMode("restock")}
							>
								<Text className="text-white text-lg font-semibold">Batch Prep</Text>
								<Text className="text-[rgba(255,255,255,0.5)] text-sm">Add prepped component stock</Text>
							</TouchableOpacity>
							<TouchableOpacity
								className="bg-lighterBg rounded-xl p-4 border border-faintWhite"
								onPress={() => setMode("correct")}
							>
								<Text className="text-white text-lg font-semibold">Count Correction</Text>
								<Text className="text-[rgba(255,255,255,0.5)] text-sm">Set the actual stock level</Text>
							</TouchableOpacity>
							<TouchableOpacity
								className="bg-red-500/20 rounded-xl p-4 border border-red-500/30"
								onPress={() => setMode("out")}
							>
								<Text className="text-red-400 text-lg font-semibold">We Are Out</Text>
								<Text className="text-red-400/60 text-sm">Set stock to zero</Text>
							</TouchableOpacity>
						</View>
					) : mode === "out" ? (
						<View className="gap-4">
							<Text className="text-[rgba(255,255,255,0.7)] text-base">
								This will set {item.name} stock to 0.
							</Text>
							{error && <Text className="text-red-400 text-sm">{error}</Text>}
							<View className="flex-row gap-3">
								<TouchableOpacity
									className="flex-1 bg-lighterBg rounded-xl p-4 items-center border border-faintWhite"
									onPress={() => { setMode("menu"); setError(null); }}
								>
									<Text className="text-white text-lg font-semibold">Cancel</Text>
								</TouchableOpacity>
								<TouchableOpacity
									className="flex-1 bg-red-500 rounded-xl p-4 items-center"
									onPress={handleSubmit}
									disabled={submitting}
								>
									{submitting ? (
										<ActivityIndicator color="white" />
									) : (
										<Text className="text-white text-lg font-semibold">Confirm</Text>
									)}
								</TouchableOpacity>
							</View>
						</View>
					) : (
						<View className="gap-3">
							<Text className="text-[rgba(255,255,255,0.7)] text-base">
								{mode === "restock" ? "How much to add?" : "What is the actual level?"}
							</Text>
							<TextInput
								className="bg-lighterBg rounded-xl p-4 text-white text-lg border border-faintWhite"
								placeholder={`Amount (${displayUnit})`}
								placeholderTextColor="rgba(255,255,255,0.3)"
								keyboardType="decimal-pad"
								value={amount}
								onChangeText={setAmount}
							/>
							<TextInput
								className="bg-lighterBg rounded-xl p-4 text-white text-base border border-faintWhite"
								placeholder="Notes (optional)"
								placeholderTextColor="rgba(255,255,255,0.3)"
								value={notes}
								onChangeText={setNotes}
							/>
							{error && <Text className="text-red-400 text-sm">{error}</Text>}
							<View className="flex-row gap-3">
								<TouchableOpacity
									className="flex-1 bg-lighterBg rounded-xl p-4 items-center border border-faintWhite"
									onPress={() => { setMode("menu"); setAmount(""); setNotes(""); setError(null); }}
								>
									<Text className="text-white text-lg font-semibold">Cancel</Text>
								</TouchableOpacity>
								<TouchableOpacity
									className={twMerge("flex-1 rounded-xl p-4 items-center")}
									style={{ backgroundColor: primaryColor ?? "#6366f1" }}
									onPress={handleSubmit}
									disabled={submitting || !amount}
								>
									{submitting ? (
										<ActivityIndicator color="white" />
									) : (
										<Text className="text-white text-lg font-semibold">Save</Text>
									)}
								</TouchableOpacity>
							</View>
						</View>
					)}
				</View>
			</KeyboardAvoidingView>
		</Modal>
	);
}
