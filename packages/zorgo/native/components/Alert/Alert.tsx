import React, { useState } from "react";
import { Text, View, TouchableOpacity, TextInput } from "react-native";
import type {
	AlertOption,
	AlertPage,
	AlertResponsePath,
} from "../../../universal/agentSchemas";
import { NavArrowLeft, NavArrowRight, Xmark } from "iconoir-react-native";
import { API_BASE_URL } from "../../../universal/constants";

type AlertProps = {
	alertId: string;
	alertPage: AlertPage;
	onClose?: () => void;
	onNext?: () => void;
	onPrev?: () => void;
	currentIndex?: number;
	totalCount?: number;
};

/**
 * Alert component. Use in an absolutely positioned wrapper.
 * Pass the database alertId so responses can be tracked.
 */
export default function Alert({
	alertId,
	alertPage,
	onClose,
	onNext,
	onPrev,
	currentIndex,
	totalCount,
}: AlertProps) {
	const [responsePath, setResponsePath] = useState<AlertResponsePath>([]);
	const [pageTrace, setPageTrace] = useState<AlertPage[]>([alertPage]);
	const currentPage = pageTrace[pageTrace.length - 1];

	const optionsAlphabetical = [...currentPage.options].sort((a, b) =>
		a.label.localeCompare(b.label),
	);

	const optionsByType = optionsAlphabetical.reduce(
		(acc, option) => {
			acc[option.inputType] = [...(acc[option.inputType] || []), option];
			return acc;
		},
		{} as Record<AlertOption["inputType"], AlertOption[]>,
	);

	function handleOptionPress(option: AlertOption, value?: string) {
		const newPath = [
			...responsePath,
			{ pageId: currentPage.pageId, value: value || option.value },
		];

		setResponsePath(newPath);

		if (option.next) {
			setPageTrace([...pageTrace, option.next]);
		} else {
			if (onClose) onClose();
			handleCompleteResponse(newPath);
		}
	}

	function handleBackPress() {
		setPageTrace(pageTrace.slice(0, -1));
		setResponsePath(responsePath.slice(0, -1));
	}

	function handleCompleteResponse(finalPath: AlertResponsePath) {
		fetch(`${API_BASE_URL}/alerts/${alertId}/respond`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ responsePath: finalPath }),
		}).catch((err) => console.error("[ALERT] Failed to submit response:", err));
	}

	return (
		<View
			className="w-80 bg-lighterBg rounded-xl p-4 shadow-2xl border border-faintWhite flex flex-col gap-3"
			style={{ elevation: 5 }}>
			{/* Header */}
			<View className="flex flex-row items-center justify-between pb-2 mb-1">
				<View className="flex flex-row items-center gap-2">
					{pageTrace.length > 1 ? (
						<TouchableOpacity onPress={handleBackPress} className="p-1">
							<NavArrowLeft color="#fff" height={20} width={20} />
						</TouchableOpacity>
					) : totalCount && totalCount > 1 ? (
						<View className="flex flex-row items-center gap-1">
							<TouchableOpacity
								onPress={onPrev}
								disabled={currentIndex === 0}
								className={`p-1 ${currentIndex === 0 ? "opacity-30" : ""}`}>
								<NavArrowLeft color="#fff" height={20} width={20} />
							</TouchableOpacity>
							<Text className="text-white text-xs font-medium">
								{(currentIndex ?? 0) + 1} of {totalCount}
							</Text>
							<TouchableOpacity
								onPress={onNext}
								disabled={currentIndex === totalCount - 1}
								className={`p-1 ${currentIndex === totalCount - 1 ? "opacity-30" : ""}`}>
								<NavArrowRight color="#fff" height={20} width={20} />
							</TouchableOpacity>
						</View>
					) : null}
				</View>
				{onClose && (
					<TouchableOpacity onPress={onClose} className="p-1">
						<Xmark color="white" height={20} width={20} />
					</TouchableOpacity>
				)}
			</View>

			<Text className="text-white text-lg font-bold tracking-tight">
				{currentPage.title}
			</Text>

			<Text className="text-white text-sm leading-5">
				{currentPage.body}
			</Text>

			{/* Options */}
			<View className="flex-col gap-2 mt-1">
				{optionsByType.text?.map((option) => (
					<TextOption
						key={option.value}
						option={option}
						handleOptionPress={handleOptionPress}
					/>
				))}
				{optionsByType.number?.map((option) => (
					<NumberOption
						key={option.value}
						option={option}
						handleOptionPress={handleOptionPress}
					/>
				))}

				{optionsByType.select && optionsByType.select.length > 0 && (
					<View className="flex-row flex-wrap gap-2 mt-1">
						{optionsByType.select.map((option) => (
							<SelectOption
								key={option.value}
								option={option}
								handleOptionPress={handleOptionPress}
							/>
						))}
					</View>
				)}
			</View>
		</View>
	);
}

function SelectOption({
	option,
	handleOptionPress,
}: {
	option: AlertOption;
	handleOptionPress: (option: AlertOption, value?: string) => void;
}) {
	return (
		<TouchableOpacity
			className="bg-darkerBg active:bg-black px-4 py-2.5 rounded-lg flex-1 min-w-[100px] items-center justify-center border border-faintWhite"
			onPress={() => handleOptionPress(option)}>
			<Text className="text-white font-medium text-sm">{option.label}</Text>
		</TouchableOpacity>
	);
}

function TextOption({
	option,
	handleOptionPress,
}: {
	option: AlertOption;
	handleOptionPress: (option: AlertOption, value?: string) => void;
}) {
	const [text, setText] = useState("");
	return (
		<View className="bg-darkerBg p-3 rounded-lg flex-col gap-2 border border-faintWhite">
			<Text className="text-[rgba(255,255,255,0.6)] text-xs font-medium uppercase tracking-wider">
				{option.label}
			</Text>
			<TextInput
				className="text-white bg-black/20 px-3 py-2 rounded-md border border-faintWhite text-sm"
				placeholder="Type here..."
				placeholderTextColor="rgba(255,255,255,0.4)"
				value={text}
				onChangeText={setText}
				onSubmitEditing={() => handleOptionPress(option, text)}
				returnKeyType="send"
			/>
		</View>
	);
}

function NumberOption({
	option,
	handleOptionPress,
}: {
	option: AlertOption;
	handleOptionPress: (option: AlertOption, value?: string) => void;
}) {
	const [text, setText] = useState("");
	return (
		<View className="bg-darkerBg p-3 rounded-lg flex-col gap-2 border border-faintWhite">
			<Text className="text-[rgba(255,255,255,0.6)] text-xs font-medium uppercase tracking-wider">
				{option.label}
			</Text>
			<TextInput
				className="text-white bg-black/20 px-3 py-2 rounded-md border border-faintWhite text-sm"
				placeholder="0"
				placeholderTextColor="rgba(255,255,255,0.4)"
				keyboardType="numeric"
				value={text}
				onChangeText={setText}
				onSubmitEditing={() => handleOptionPress(option, text)}
				returnKeyType="send"
			/>
		</View>
	);
}
