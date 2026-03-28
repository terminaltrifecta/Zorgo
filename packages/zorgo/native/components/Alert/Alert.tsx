import React, { useState } from "react";
import { Text, View, TouchableOpacity, TextInput } from "react-native";
import type {
	AlertOption,
	AlertPage,
	AlertResponsePath,
} from "../../../universal/agentSchemas";
import { NavArrowLeft } from "iconoir-react-native";
import { API_BASE_URL } from "../../../universal/constants";

/**
 * Alert component positioned absolutely relative to its parent.
 * Pass the database alertId so responses can be tracked.
 */
export default function Alert({ alertId, alertPage }: { alertId: string; alertPage: AlertPage }) {
	const [visible, setVisible] = useState(true);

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
			setVisible(false);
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

	if (!visible) return null;

	return (
		<View 
			className="absolute bottom-full left-0 mb-8 w-80 bg-slate-800 rounded-xl p-4 shadow-2xl border border-slate-700 flex flex-col gap-3"
			style={{ elevation: 5 }}>
			
			{/* Header */}
			<View className="flex flex-row items-center gap-2">
				{pageTrace.length > 1 && (
					<TouchableOpacity onPress={handleBackPress} className="p-1">
						<NavArrowLeft color="#94a3b8" height={20} width={20} />
					</TouchableOpacity>
				)}
				<Text className="text-white text-lg font-bold tracking-tight">
					{currentPage.title}
				</Text>
			</View>

			<Text className="text-slate-300 text-sm leading-5">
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
			className="bg-slate-700 active:bg-slate-600 px-4 py-2.5 rounded-lg flex-1 min-w-[100px] items-center justify-center border border-slate-600"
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
		<View className="bg-slate-700/30 p-3 rounded-lg flex-col gap-2 border border-slate-700">
			<Text className="text-slate-400 text-xs font-medium uppercase tracking-wider">{option.label}</Text>
			<TextInput
				className="text-white bg-slate-900/50 px-3 py-2 rounded-md border border-slate-600 text-sm"
				placeholder="Type here..."
				placeholderTextColor="#475569"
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
		<View className="bg-slate-700/30 p-3 rounded-lg flex-col gap-2 border border-slate-700">
			<Text className="text-slate-400 text-xs font-medium uppercase tracking-wider">{option.label}</Text>
			<TextInput
				className="text-white bg-slate-900/50 px-3 py-2 rounded-md border border-slate-600 text-sm"
				placeholder="0"
				placeholderTextColor="#475569"
				keyboardType="numeric"
				value={text}
				onChangeText={setText}
				onSubmitEditing={() => handleOptionPress(option, text)}
				returnKeyType="send"
			/>
		</View>
	);
}