import { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import type { PaymentFailureDetails } from "@zorgo/native/store/StripeStore";
import type { PaymentOutcome as Outcome } from "../store";
import PaymentFooter from "./PaymentFooter";

const PAID_AUTO_ADVANCE_MS = 5000;

const DECLINE_MESSAGES: Record<string, string> = {
	card_declined: "Card declined — ask for another payment method.",
	insufficient_funds: "Card declined — insufficient funds.",
	do_not_honor: "Card declined — ask for another card.",
	expired_card: "Card expired — ask for a different card.",
	incorrect_cvc: "Incorrect CVC — check the security code and try again.",
	processing_error: "Payment processing error — please try again.",
};

/**
 * The phase says what the operator should do next: the card is only at fault once
 * the bank has seen it, so anything earlier is worth retrying as-is.
 */
function recoveryFor(failure: PaymentFailureDetails | null) {
	switch (failure?.phase) {
		case "create_payment_intent":
		case "retrieve_payment_intent":
			return {
				headline: "Couldn't start the payment",
				detail: "The card was never charged.",
				primary: "Try again",
			};
		case "collect_payment_method":
			return {
				headline: "Card wasn't read",
				detail: "Ask the customer to present the card again.",
				primary: "Retry card",
			};
		default:
			return {
				headline: "Card declined",
				detail:
					DECLINE_MESSAGES[failure?.declineCode ?? failure?.code ?? ""] ??
					failure?.message ??
					"Ask for another payment method.",
				primary: "Try another card",
			};
	}
}

// Flex belongs in `style`, not the className — NativeWind's flex classes do not
// drive layout on AnimatedButton's animated inner view (see AnimatedButton).
function Action({
	label,
	onPress,
	variant = "secondary",
	fill = false,
}: {
	label: string;
	onPress: () => void;
	variant?: "primary" | "secondary";
	fill?: boolean;
}) {
	return (
		<AnimatedButton
			className={twMerge(
				"rounded-xl p-5 border-2 items-center justify-center",
				variant === "primary"
					? "bg-primary border-primary"
					: "bg-lighterBg border-faintWhite",
			)}
			style={fill ? { flex: 1, flexBasis: 0, minWidth: 0 } : undefined}
			onPress={onPress}
		>
			<Text className="text-white text-lg font-semibold text-center">{label}</Text>
		</AnimatedButton>
	);
}

export default function PaymentOutcome({
	outcome,
	remaining,
	amountPaid,
	orderCode,
	onDone,
	onRetryCard,
	onSwitchToCash,
	onBackToOptions,
	onPrintReceipt,
}: {
	outcome: Outcome;
	remaining: number;
	amountPaid: number;
	orderCode: string | number | null;
	onDone: () => void;
	onRetryCard: () => void;
	onSwitchToCash: () => void;
	onBackToOptions: () => void;
	onPrintReceipt: () => void;
}) {
	const isPaid = outcome.kind === "paid";
	const [printed, setPrinted] = useState(false);

	useEffect(() => {
		void Haptics.notificationAsync(
			outcome.kind === "declined"
				? Haptics.NotificationFeedbackType.Error
				: Haptics.NotificationFeedbackType.Success,
		).catch(() => {});
	}, [outcome.kind]);

	// Only a fully-settled order clears itself. Change due, a remaining balance and
	// a decline all need the operator to read them, so they hold until dismissed.
	// Printing also pins the screen — nobody should be rushed off a receipt.
	useEffect(() => {
		if (!isPaid || printed) return;
		const timer = setTimeout(onDone, PAID_AUTO_ADVANCE_MS);
		return () => clearTimeout(timer);
	}, [isPaid, printed, onDone]);

	if (outcome.kind === "declined") {
		const { headline, detail, primary } = recoveryFor(outcome.failure);
		return (
			<View className="flex-1 bg-primaryBg p-8 justify-center gap-8">
				<View className="items-center gap-3">
					<Text className="text-white text-5xl font-semibold text-center">
						{headline}
					</Text>
					<Text className="text-white/60 text-xl text-center">{detail}</Text>
				</View>
				<View className="flex-row gap-3">
					<Action label={primary} onPress={onRetryCard} variant="primary" fill />
					<Action label="Take cash" onPress={onSwitchToCash} fill />
					<Action label="Other options" onPress={onBackToOptions} fill />
				</View>
			</View>
		);
	}

	const amount =
		outcome.kind === "change_due"
			? outcome.change
			: outcome.kind === "paid"
				? amountPaid
				: remaining;
	const label =
		outcome.kind === "change_due"
			? "Change Due"
			: outcome.kind === "balance_due"
				? "Balance Remaining"
				: "Paid in Full";

	return (
		<View className="flex-1 bg-primaryBg">
			<Pressable className="flex-1 items-center justify-center gap-2" onPress={onDone}>
				{isPaid && (
					<Animated.View
						entering={ZoomIn.springify().damping(12)}
						className="w-28 h-28 rounded-full bg-green-500/20 border border-green-500 items-center justify-center mb-4"
					>
						<Text className="text-6xl font-bold text-green-400">✓</Text>
					</Animated.View>
				)}
				<Text className="text-white/35 text-sm uppercase tracking-widest">
					{label}
				</Text>
				<Text
					className="text-white font-semibold text-center leading-none"
					style={{ fontSize: 128 }}
				>
					${(amount / 100).toFixed(2)}
				</Text>
				{isPaid && orderCode !== null && (
					<Text className="text-white/35 text-2xl mt-4">Order #{orderCode}</Text>
				)}
				{outcome.kind === "balance_due" && (
					<Text className="text-white/60 text-xl mt-4">
						Collect the rest to close this order.
					</Text>
				)}
			</Pressable>

			{isPaid && (
				<View className="px-8 pb-2">
					<Action
						label="Print receipt"
						onPress={() => {
							setPrinted(true);
							onPrintReceipt();
						}}
					/>
				</View>
			)}
			<PaymentFooter
				label={outcome.kind === "balance_due" ? "Collect balance" : "Done"}
				onPress={onDone}
			/>
		</View>
	);
}
