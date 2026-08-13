import { View, Text, Pressable } from "react-native";
import type { PaymentFailureDetails } from "@zorgo/native/store/StripeStore";
import type { PaymentOutcome as Outcome } from "../store";
import PaymentFooter from "./PaymentFooter";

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

function Action({
	label,
	onPress,
	variant = "secondary",
}: {
	label: string;
	onPress: () => void;
	variant?: "primary" | "secondary";
}) {
	return (
		<Pressable
			className={`flex-1 rounded-xl p-5 border-2 active:opacity-70 ${
				variant === "primary"
					? "bg-primary border-primary"
					: "bg-lighterBg border-faintWhite"
			}`}
			onPress={onPress}
		>
			<Text className="text-white text-lg font-semibold text-center">{label}</Text>
		</Pressable>
	);
}

export default function PaymentOutcome({
	outcome,
	remaining,
	onDone,
	onRetryCard,
	onSwitchToCash,
	onBackToOptions,
	onPrintReceipt,
}: {
	outcome: Outcome;
	remaining: number;
	onDone: () => void;
	onRetryCard: () => void;
	onSwitchToCash: () => void;
	onBackToOptions: () => void;
	onPrintReceipt: () => void;
}) {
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
					<Action label={primary} onPress={onRetryCard} variant="primary" />
					<Action label="Take cash" onPress={onSwitchToCash} />
					<Action label="Other options" onPress={onBackToOptions} />
				</View>
			</View>
		);
	}

	const amount = outcome.kind === "change_due" ? outcome.change : remaining;
	const label =
		outcome.kind === "change_due"
			? "Change Due"
			: outcome.kind === "balance_due"
				? "Balance Remaining"
				: "Paid in Full";

	return (
		<View className="flex-1 bg-primaryBg">
			<View className="flex-1 items-center justify-center gap-2">
				<Text className="text-white/35 text-sm uppercase tracking-widest">
					{label}
				</Text>
				{outcome.kind === "paid" ? (
					<Text className="text-white font-semibold text-8xl text-center">
						Payment Complete
					</Text>
				) : (
					<Text
						className="text-white font-semibold text-center leading-none"
						style={{ fontSize: 128 }}
					>
						${(amount / 100).toFixed(2)}
					</Text>
				)}
				{outcome.kind === "balance_due" && (
					<Text className="text-white/60 text-xl mt-4">
						Collect the rest to close this order.
					</Text>
				)}
			</View>

			{outcome.kind === "paid" && (
				<View className="px-8 pb-2">
					<Action label="Print receipt" onPress={onPrintReceipt} />
				</View>
			)}
			<PaymentFooter
				label={outcome.kind === "balance_due" ? "Collect balance" : "Done"}
				onPress={onDone}
			/>
		</View>
	);
}
