import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { View, Pressable, TextInput, Text, type ViewStyle } from "react-native";
import useCartStore from "@zorgo/universal/store/CartStore";
import { twMerge } from "tailwind-merge";

interface TipSelectionProps {
	subtotal: number;
}

type PresetKey = "10" | "15" | "20";

export default function TipSelection({ subtotal }: TipSelectionProps) {
	const setTip = useCartStore((state) => state.setTip);
	const inputRef = useRef<TextInput>(null);

	const [presetKey, setPresetKey] = useState<PresetKey | null>(null);
	const [customInput, setCustomInput] = useState("");
	const [customFocused, setCustomFocused] = useState(false);

	const applyTipCents = useCallback(
		(cents: number) => {
			setTip(Math.max(0, Math.round(cents)));
		},
		[setTip],
	);

	const tipForPercent = (pct: number) =>
		Math.round((subtotal * pct) / 100);

	useEffect(() => {
		if (presetKey == null) return;
		const pct = presetKey === "10" ? 10 : presetKey === "15" ? 15 : 20;
		applyTipCents(tipForPercent(pct));
	}, [subtotal, presetKey, applyTipCents]);

	const handlePresetPress = (key: PresetKey) => {
		if (presetKey === key) {
			setPresetKey(null);
			applyTipCents(0);
		} else {
			setPresetKey(key);
			setCustomInput("");
			const pct = key === "10" ? 10 : key === "15" ? 15 : 20;
			applyTipCents(tipForPercent(pct));
		}
	};

	const handleCustomChange = (raw: string) => {
		const val = raw.startsWith("$") ? raw.slice(1) : raw;
		const sanitized = val
			.replace(/[^0-9.]/g, "")
			.replace(/(\..*?)\..*/g, "$1")
			.replace(/(\.\d{2})\d+/g, "$1");
		setCustomInput(sanitized);
		setPresetKey(null);
		if (sanitized === "" || sanitized === ".") {
			applyTipCents(0);
			return;
		}
		const n = parseFloat(sanitized);
		if (!Number.isNaN(n)) {
			applyTipCents(Math.round(n * 100));
		}
	};

	const handleCustomBlur = () => {
		setCustomFocused(false);
		const n = parseFloat(customInput);
		if (!customInput || Number.isNaN(n) || n === 0) {
			setCustomInput("");
			applyTipCents(0);
		} else {
			setCustomInput(n.toFixed(2));
		}
	};

	const presets: { key: PresetKey; pct: number }[] = [
		{ key: "10", pct: 10 },
		{ key: "15", pct: 15 },
		{ key: "20", pct: 20 },
	];

	const isCustomSelected = presetKey === null && customInput !== "";
	const displayValue = customInput ? `$${customInput}` : "";

	return (
		<View className="w-full gap-3">
			<View className="flex-row gap-3 w-full">
				{presets.slice(0, 2).map(({ key, pct }) => {
					const cents = tipForPercent(pct);
					return (
						<TipBtn
							key={key}
							amount={`$${(cents / 100).toFixed(2)}`}
							pct={pct}
							selected={presetKey === key}
							onPress={() => handlePresetPress(key)}
						/>
					);
				})}
			</View>

			<View className="flex-row gap-3 w-full">
				{presets.slice(2).map(({ key, pct }) => {
					const cents = tipForPercent(pct);
					return (
						<TipBtn
							key={key}
							amount={`$${(cents / 100).toFixed(2)}`}
							pct={pct}
							selected={presetKey === key}
							onPress={() => handlePresetPress(key)}
						/>
					);
				})}

				<Pressable
					className={twMerge(
						"rounded-xl py-5 border-2 items-center justify-center active:opacity-70",
						isCustomSelected
							? "bg-primary border-primary"
							: "bg-lighterBg border-faintWhite",
					)}
					style={CELL_STYLE}
					onPress={() => inputRef.current?.focus()}
				>
					{createElement(TextInput, {
						ref: inputRef,
						style: { padding: 0, paddingHorizontal: 8, minWidth: 0, color: "#ffffff", fontSize: 16, fontWeight: "600", textAlign: "center", width: "100%" },
						keyboardType: "decimal-pad",
						placeholder: customFocused ? "0.00" : "Custom",
						placeholderTextColor: "rgba(255,255,255,0.45)",
						value: displayValue,
						onChangeText: handleCustomChange,
						onFocus: () => {
							setCustomFocused(true);
							setPresetKey(null);
						},
						onBlur: handleCustomBlur,
					})}
				</Pressable>
			</View>
		</View>
	);
}

const CELL_STYLE: ViewStyle = {
	flex: 1,
	flexBasis: 0,
	minWidth: 0,
	elevation: 10,
};

function TipBtn({
	amount,
	pct,
	selected,
	onPress,
}: {
	amount: string;
	pct: number;
	selected: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			className={twMerge(
				"rounded-xl py-5 border-2 items-center justify-center active:opacity-70",
				selected ? "bg-primary border-primary" : "bg-lighterBg border-faintWhite",
			)}
			onPress={onPress}
			style={CELL_STYLE}
		>
			<Text className="text-base font-semibold text-white" numberOfLines={1}>
				{amount}
				<Text className="text-white/60 font-normal"> · {pct}%</Text>
			</Text>
		</Pressable>
	);
}
