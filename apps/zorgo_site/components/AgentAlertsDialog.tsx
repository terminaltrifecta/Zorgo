"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild, Field, Label } from "@headlessui/react";
import { AgentAlertStore, type AlertOption, type AlertPage, type AlertResponsePath } from "@zorgo";
import { ArrowLeft, ChevronLeft, ChevronRight, X } from "lucide-react";
import { API_BASE_URL } from "@zorgo";

export function AgentAlertsDialog() {
	const alerts = AgentAlertStore((state) => state.alerts);
	// Only care about pending ones
	const activeAlerts = alerts.filter(a => a.status === "pending" || a.status === "seen");

	const [currentIndex, setCurrentIndex] = useState(0);

	// Ensure currentIndex is within bounds
	useEffect(() => {
		if (activeAlerts.length > 0 && currentIndex >= activeAlerts.length) {
			setCurrentIndex(activeAlerts.length - 1);
		} else if (activeAlerts.length === 0 && currentIndex !== 0) {
			setCurrentIndex(0);
		}
	}, [activeAlerts.length, currentIndex]);

	const isOpen = activeAlerts.length > 0;

	if (!isOpen) return null;

	const currentAlert = activeAlerts[currentIndex];
	if (!currentAlert) return null;

	return (
		<Transition show={isOpen}>
			<Dialog onClose={() => {}} className="relative z-50">
				{/* Backdrop */}
				<TransitionChild
					enter="ease-out duration-300"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-200"
					leaveFrom="opacity-100"
					leaveTo="opacity-0"
				>
					<div className="fixed inset-0 bg-black/30 backdrop-blur-sm" aria-hidden="true" />
				</TransitionChild>

				{/* Dialog placement */}
				<div className="fixed inset-0 flex w-screen items-center justify-center p-4 sm:p-6">
					<TransitionChild
						enter="ease-out duration-300"
						enterFrom="opacity-0 scale-95"
						enterTo="opacity-100 scale-100"
						leave="ease-in duration-200"
						leaveFrom="opacity-100 scale-100"
						leaveTo="opacity-0 scale-95"
					>
						<DialogPanel className="mx-auto w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
							{/* Header area with nav if multiple alerts */}
							<div className="flex items-center justify-between border-b px-4 py-3 bg-gray-50">
								<div className="flex items-center gap-2">
									<div className="flex items-center gap-1">
										<button
											onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
											disabled={currentIndex === 0}
											className="p-1 rounded-md text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
										>
											<ChevronLeft className="w-5 h-5" />
										</button>
										<span className="text-sm font-medium text-gray-700">
											{currentIndex + 1} of {activeAlerts.length}
										</span>
										<button
											onClick={() => setCurrentIndex((prev) => Math.min(activeAlerts.length - 1, prev + 1))}
											disabled={currentIndex === activeAlerts.length - 1}
											className="p-1 rounded-md text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
										>
											<ChevronRight className="w-5 h-5" />
										</button>
									</div>
									<span className="ml-2 px-2 py-0.5 rounded-full text-xs font-semibold bg-zirple-100 text-zirple-700">
										Agent Alert
									</span>
								</div>
								
								<button 
									onClick={() => {
										// Dismiss or mark seen? Let's just mark seen or dismiss
										if (currentAlert?.id) {
											AgentAlertStore.getState().dismiss(currentAlert.id, "User closed dialog");
										}
									}}
									className="p-1.5 rounded-md text-gray-400 hover:bg-gray-200 hover:text-gray-600 transition-colors"
								>
									<X className="w-5 h-5" />
								</button>
							</div>

							{/* Active Alert Body */}
							<AlertContent alert={currentAlert} />
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}

function AlertContent({ alert }: { alert: any }) {
	const [responsePath, setResponsePath] = useState<AlertResponsePath>([]);
	const [pageTrace, setPageTrace] = useState<AlertPage[]>([alert.alert_page]);
	const currentPage = pageTrace[pageTrace.length - 1];

	// Reset if alert changes
	useEffect(() => {
		setResponsePath([]);
		setPageTrace([alert.alert_page]);
	}, [alert]);

	if (!currentPage) return null;

	const optionsAlphabetical = [...(currentPage.options || [])].sort((a, b) =>
		a.label.localeCompare(b.label),
	);

	const optionsByType = optionsAlphabetical.reduce(
		(acc, option) => {
			acc[option.inputType] = [...(acc[option.inputType] || []), option];
			return acc;
		},
		{} as Record<AlertOption["inputType"], AlertOption[]>,
	);

	async function handleOptionPress(option: AlertOption, value?: string) {
		const newPath = [
			...responsePath,
			{ pageId: currentPage!.pageId, value: value || option.value },
		];
		
		setResponsePath(newPath);

		if (option.next) {
			setPageTrace([...pageTrace, option.next]);
		} else {
			try {
				await AgentAlertStore.getState().respond(alert.id, newPath);
			} catch (err) {
				console.error("[ALERT] Failed to submit response:", err);
				// Depending on how you want to handle failures (toast, etc)
			}
		}
	}

	function handleBackPress() {
		setPageTrace(pageTrace.slice(0, -1));
		setResponsePath(responsePath.slice(0, -1));
	}

	return (
		<div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-white">
			<div className="flex items-center gap-3 mb-4">
				{pageTrace.length > 1 && (
					<button 
						onClick={handleBackPress}
						className="p-1.5 rounded-full hover:bg-gray-100 transition-colors text-gray-500"
					>
						<ArrowLeft className="w-5 h-5" />
					</button>
				)}
				<DialogTitle className="text-xl font-bold text-gray-900 tracking-tight">
					{currentPage.title}
				</DialogTitle>
			</div>

			<p className="text-gray-600 text-[15px] leading-relaxed mb-6 whitespace-pre-wrap">
				{currentPage.body}
			</p>

			<div className="flex flex-col gap-4">
				{optionsByType.text?.map((option) => (
					<TextOption key={option.value} option={option} handleOptionPress={handleOptionPress} />
				))}
				
				{optionsByType.number?.map((option) => (
					<NumberOption key={option.value} option={option} handleOptionPress={handleOptionPress} />
				))}

				{optionsByType.select && optionsByType.select.length > 0 && (
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
						{optionsByType.select.map((option) => (
							<SelectOption key={option.value} option={option} handleOptionPress={handleOptionPress} />
						))}
					</div>
				)}
			</div>
		</div>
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
		<button
			onClick={() => handleOptionPress(option)}
			className="w-full py-3 px-4 bg-white border border-gray-200 hover:border-zirple-400 hover:bg-zirple-50 rounded-xl text-gray-800 font-medium text-[15px] shadow-sm transition-all active:scale-[0.98] text-center"
		>
			{option.label}
		</button>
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
		<Field className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex flex-col gap-2">
			<Label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
				{option.label}
			</Label>
			<div className="flex gap-2 items-stretch">
				<input
					type="text"
					value={text}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && text.trim()) {
							handleOptionPress(option, text.trim());
						}
					}}
					placeholder="Type your response..."
					className="flex-1 h-11 px-3 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-zirple-500/50 focus:border-zirple-500"
				/>
				<button
					disabled={!text.trim()}
					onClick={() => handleOptionPress(option, text.trim())}
					className="h-11 px-5 bg-gray-900 hover:bg-black disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
				>
					Send
				</button>
			</div>
		</Field>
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
		<Field className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex flex-col gap-2">
			<Label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
				{option.label}
			</Label>
			<div className="flex gap-2 items-stretch">
				<input
					type="number"
					value={text}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && text.trim()) {
							handleOptionPress(option, text.trim());
						}
					}}
					placeholder="0"
					className="flex-1 h-11 px-3 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-zirple-500/50 focus:border-zirple-500"
				/>
				<button
					disabled={!text.trim()}
					onClick={() => handleOptionPress(option, text.trim())}
					className="h-11 px-5 bg-gray-900 hover:bg-black disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
				>
					Send
				</button>
			</div>
		</Field>
	);
}
