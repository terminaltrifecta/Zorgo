import "../../global.css";
import { Platform, View, Text, Pressable } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";

import { usePaymentFlow } from "../hooks/usePaymentFlow";
import useCashStore from "@zorgo/native/store/CashStore";
import { openConfirmationModal } from "../components/ModalMounter";
import NoOrder from "./_components/NoOrder";
import TipSelection from "./_components/TipSelection";
import PaymentOptionButtons from "./_components/PaymentOptionButtons";
import AmountPicker, { getCashPresets, getSplitPresets } from "./_components/AmountPicker";
import CollectingPayment from "./_components/CollectingPayment";
import PaymentOutcome from "./_components/PaymentOutcome";
import PaymentMainLayout from "./_components/PaymentMainLayout";
import PaymentFooter from "./_components/PaymentFooter";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

function DrawerNotOpen() {
	const router = useRouter();
	return (
		<View className="flex-1 items-center justify-center bg-darkerBg p-8">
			<Text className="text-white text-[26px] font-bold mb-3 text-center">Drawer Not Open</Text>
			<Text className="text-white/50 text-base text-center mb-8 leading-6">
				Open and count the cash drawer before processing any transactions.
			</Text>
			<Pressable
				className="bg-lighterBg border-2 border-faintWhite rounded-xl px-6 py-3 active:opacity-70"
				onPress={() => router.replace("/settings")}
			>
				<Text className="text-white text-base font-semibold">
					Go to Settings → Cash Management
				</Text>
			</Pressable>
		</View>
	);
}

function OrderError() {
	const router = useRouter();
	return (
		<View className="flex-1 items-center justify-center bg-darkerBg p-8">
			<Text className="text-white text-[26px] font-bold mb-3 text-center">Something Went Wrong</Text>
			<Text className="text-white/50 text-base text-center mb-8 leading-6">
				We couldn't create your order. Please go back and try again.
			</Text>
			<Pressable
				className="bg-lighterBg border-2 border-faintWhite rounded-xl px-6 py-3 active:opacity-70"
				onPress={() => router.back()}
			>
				<Text className="text-white text-base font-semibold">Go Back</Text>
			</Pressable>
		</View>
	);
}

export default function Payment() {
	const { orderId } = useLocalSearchParams<{ orderId?: string }>();
	const id = orderId ? Number(orderId) : null;
	const pf = usePaymentFlow(id);

	const cashSessionsEnabled = useCashStore((s) => s.cashSessionsEnabled);

	if (pf.orderCreationError) return <OrderError />;
	if (cashSessionsEnabled && !pf.activeSessionId) return <DrawerNotOpen />;

	switch (pf.flow.step) {
		case "split_amount":
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.remaining}
					amountPaid={pf.amountPaidTowardOrder}
					onBack={pf.cancel}
				>
					<AmountPicker
						presets={getSplitPresets(pf.remaining)}
						max={pf.remaining}
						onConfirm={pf.confirmSplitAmount}
					/>
				</PaymentMainLayout>
			);

		case "pick_payment_type":
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.flow.splitAmount}
					amountPaid={pf.amountPaidTowardOrder}
					onBack={pf.cancel}
				>
					<View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24 }}>
						<PaymentOptionButtons
							onCash={() => pf.confirmPaymentType("cash")}
							onCard={() => pf.confirmPaymentType("card")}
							onPayLater={pf.payLater}
						/>
					</View>
				</PaymentMainLayout>
			);

		case "tip": {
			const chargeBase = pf.flow.splitAmount ?? pf.remaining;
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={chargeBase + pf.selectedTip}
					amountPaid={pf.amountPaidTowardOrder}
					tip={pf.selectedTip}
					onBack={pf.cancel}
				>
					<View style={{ flex: 1 }}>
						<View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, gap: 12 }}>
							<Text className="text-white/60 text-xl text-center">
								Choose a tip amount.
							</Text>
							<TipSelection subtotal={chargeBase} />
						</View>
						<PaymentFooter
							onPress={() => void pf.confirmTip()}
							loading={pf.tipLoading}
						/>
					</View>
				</PaymentMainLayout>
			);
		}

		case "cash_tender":
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.flow.splitAmount ?? pf.remaining}
					amountPaid={pf.amountPaidTowardOrder}
					onBack={pf.cancel}
				>
					<AmountPicker
						presets={getCashPresets(pf.flow.splitAmount ?? pf.remaining)}
						onConfirm={pf.confirmCashTender}
					/>
				</PaymentMainLayout>
			);

		case "collecting":
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.flow.displayAmount}
					amountPaid={pf.amountPaidTowardOrder}
					tip={pf.flow.tipCents}
					onBack={() => {
						openConfirmationModal({
							header: "Cancel payment attempt?",
							description: "The card has not been charged.",
							confirm: {
								handle: pf.cancel,
								text: "Cancel payment",
								dismissMode: "close",
							},
							reject: { handle: () => {}, text: "Keep waiting", dismissMode: "close" },
						});
					}}
				>
					<CollectingPayment
						cardClientSecret={pf.flow.clientSecret}
						orderId={id!}
						totalWithTip={pf.flow.displayAmount}
						tipCents={pf.flow.tipCents}
						onSuccess={pf.onCardSuccess}
						onFailure={pf.onCardFailure}
					/>
				</PaymentMainLayout>
			);

		case "outcome":
			return (
				<PaymentOutcome
					outcome={pf.flow.outcome}
					remaining={pf.remaining}
					amountPaid={pf.amountPaidTowardOrder}
					orderCode={pf.order?.order_code ?? pf.orderId}
					onDone={pf.outcomeDone}
					onRetryCard={pf.retryCard}
					onSwitchToCash={pf.switchToCash}
					onBackToOptions={pf.backToOptions}
					onPrintReceipt={pf.printReceipt}
				/>
			);

		default: // "main"
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.remaining}
					amountPaid={pf.amountPaidTowardOrder}
					onBack={pf.cancel}
				>
					<View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24 }}>
						<PaymentOptionButtons
							onCash={pf.startCash}
							onCard={pf.startCard}
							onSplit={pf.startSplit}
							onPayLater={pf.payLater}
							disabled={!pf.canPay}
						/>
					</View>
				</PaymentMainLayout>
			);
	}
}
