import { useCallback, useEffect, useRef, useState } from "react";
import {
	View,
	Text,
	Pressable,
	ScrollView,
	TextInput,
	Keyboard,
	useWindowDimensions,
} from "react-native";
import useCartStore from "@zorgo/universal/store/CartStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { KeyboardAwareScreen } from "../../components/EmployeeInputComponents";

interface TipSelectionProps {
	subtotal: number; // in cents (pre-tip balance)
}

type PresetKey = "none" | "10" | "15" | "20";

export default function TipSelection({ subtotal }: TipSelectionProps) {
	const setTip = useCartStore((state) => state.setTip);
	const inputRef = useRef<TextInput>(null);

	const [presetKey, setPresetKey] = useState<PresetKey | null>("none");
	const [customInput, setCustomInput] = useState("");

	const applyTipCents = useCallback(
		(cents: number) => {
			setTip(Math.max(0, Math.round(cents)));
		},
		[setTip],
	);

	const tipForPercent = (pct: number) =>
		Math.round((subtotal * pct) / 100);

	const presets: { key: PresetKey; label: string; cents?: number }[] = [
		{ key: "none", label: "No tip", cents: 0 },
		{ key: "10", label: "10%", cents: tipForPercent(10) },
		{ key: "15", label: "15%", cents: tipForPercent(15) },
		{ key: "20", label: "20%", cents: tipForPercent(20) },
	];

	const handlePresetPress = (key: PresetKey, cents: number) => {
		setPresetKey(key);
		setCustomInput("");
		applyTipCents(cents);
	};

	const handleCustomChange = (val: string) => {
		const sanitized = val
			.replace(/[^0-9.]/g, "")
			.replace(/(\..*?)\..*/g, "$1")
			.replace(/(\.\d{2})\d+/g, "$1");
		setCustomInput(sanitized);
		setPresetKey(null);
		const n = parseFloat(sanitized);
		if (sanitized === "" || sanitized === ".") {
			applyTipCents(0);
			return;
		}
		if (!Number.isNaN(n)) {
			applyTipCents(Math.round(n * 100));
		}
	};

	useEffect(() => {
		if (presetKey == null || presetKey === "none") return;
		const pct =
			presetKey === "10" ? 10 : presetKey === "15" ? 15 : 20;
		applyTipCents(tipForPercent(pct));
	}, [subtotal, presetKey, applyTipCents]);

	return (

		<KeyboardAwareScreen
			spaceHeight={112}
			centerWhenKeyboardHidden={false}
			keyboardPaddingBottom={0}
			restingPaddingBottom={0}
			applyKeyboardInset={false}
		>
			<Text className="text-white text-center text-2xl opacity-75 mb-4">
				Choose a tip amount.
			</Text>

			<View className="flex-row flex-wrap justify-center gap-3 w-3/4 mx-auto">
				{presets.map(({ key, label, cents }) => {
					const isSelected =
						presetKey === key && customInput === "";
					return (
						<AnimatedButton
							key={key}
							onPress={() => handlePresetPress(key, cents ?? 0)}
							className={`min-w-[140px] flex-1 rounded-xl py-8 border-2 items-center justify-center ${isSelected
								? "bg-primary border-primary"
								: "bg-lighterBg border-faintWhite"
								}`}
							style={{ elevation: 10 }}
						>
							<Text className="text-3xl font-semibold text-white">
								{cents ? `$${(cents / 100).toFixed(2)}` : label}
							</Text>
							<Text className="text-base text-white opacity-60 mt-1">
								{cents ? label : null}
							</Text>
						</AnimatedButton>
					);
				})}

				<Pressable
					className={`min-w-[140px] flex-1 rounded-xl py-6 border-2 items-center justify-center ${presetKey === null && customInput !== ""
						? "bg-primary border-primary"
						: "bg-lighterBg border-faintWhite"
						}`}
					style={{ elevation: 10 }}
					onPress={() => inputRef.current?.focus()}
				>
					<Text className="text-white text-base opacity-60 mb-1">
						Custom tip
					</Text>
					<TextInput
						ref={inputRef}
						className="text-white text-3xl font-semibold text-center w-full px-2"
						keyboardType="decimal-pad"
						placeholder="0.00"
						placeholderTextColor="#ffffff55"
						value={customInput}
						onChangeText={handleCustomChange}
						onFocus={() => setPresetKey(null)}
					/>
				</Pressable>
			</View>
		</KeyboardAwareScreen>
	);
}
