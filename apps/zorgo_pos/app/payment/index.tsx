import "../../global.css";
import React from "react";
import { View, Text, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";

import { usePaymentFlow } from "../hooks/usePaymentFlow";
import useCashStore from "@zorgo/native/store/CashStore";
import NoOrder from "./_components/NoOrder";
import Loading from "./_components/Loading";
import TipSelection from "./_components/TipSelection";
import PaymentOptionButtons from "./_components/PaymentOptionButtons";
import AmountPicker from "./_components/AmountPicker";
import CollectingPayment from "./_components/CollectingPayment";
import ChangeDue from "./_components/ChangeDue";
import BackButton from "../components/BackButton";
import { KeyboardAwareScreen } from "../components/EmployeeInputComponents";
import SplitAmountPicker from "./_components/SplitAmountPicker";
import { Button } from "@zorgo/native/components";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

function PaymentMainLayout({
	amount,
	onBack,
	children,
}: {
	amount: number;
	onBack: () => void;
	children: React.ReactNode;
}) {
	return (
		<View className="bg-primaryBg h-full pt-40">
			<BackButton onPress={onBack} />
			<KeyboardAwareScreen
				spaceHeight={98}
				centerWhenKeyboardHidden={false}
				keyboardPaddingBottom={32}
				restingPaddingBottom={48}
				applyKeyboardInset={false}
			>
				<View className="gap-2 flex-1 justify-end items-center px-2">
					<Text className="text-[128px] font-semibold text-white text-center">
						${(amount / 100).toFixed(2)}
					</Text>
				</View>
				<View className="flex-row gap-4 p-4 items-start justify-center flex-1">
					{children}
				</View>
			</KeyboardAwareScreen>
		</View>
	);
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

export default function Payment() {
	const { orderId } = useLocalSearchParams<{ orderId?: string }>();
	const id = Number(orderId);
	const pf = usePaymentFlow(id);

	const cashSessionsEnabled = useCashStore((s) => s.cashSessionsEnabled);

	if (!id) return <NoOrder />;
	if (!pf.orderReady) return <Loading />;
	if (!pf.order) return <NoOrder />;
	if (cashSessionsEnabled && !pf.activeSessionId) return <DrawerNotOpen />;

	switch (pf.flow.step) {
		case "split_amount":
			return (
				<SplitAmountPicker
					remaining={pf.remaining}
					onConfirm={pf.confirmSplitAmount}
					onBack={pf.cancel}
				/>
			);

		case "pick_payment_type":
			return (
				<PaymentMainLayout amount={pf.flow.splitAmount} onBack={pf.cancel}>
					<PaymentOptionButtons
						onCash={() => pf.confirmPaymentType("cash")}
						onCard={() => pf.confirmPaymentType("card")}
						onPayLater={pf.payLater}
						onPrintBill={pf.printBill}
					/>
				</PaymentMainLayout>
			);

		case "tip":
			return (
				<KeyboardAvoidingView
					behavior={Platform.OS === "ios" ? "padding" : "height"}
					className="flex-1 p-8 bg-primaryBg"
				>
					<BackButton onPress={pf.cancel} />
					<View className="gap-2 flex-1 justify-end items-center px-2">
						<Text className="text-[128px] font-semibold text-white text-center leading-none">
							${(pf.selectedTip / 100).toFixed(2)}
						</Text>
					</View>
					<View className="flex-1 w-full min-h-[200px]">
						<TipSelection subtotal={pf.remaining} />
					</View>
					<View className="items-center">
						<Button
							type="action"
							label="Continue"
							onPress={() => void pf.confirmTip()}
							loading={pf.tipLoading}
							className="min-w-[280px]"
							style={{ elevation: 10 }}
						/>
					</View>
				</KeyboardAvoidingView>
			);

		case "cash_tender":
			return (
				<AmountPicker
					total={pf.flow.splitAmount ?? pf.remaining}
					onConfirm={pf.confirmCashTender}
					onBack={pf.cancel}
				/>
			);

		case "collecting":
			return (
				<CollectingPayment
					cardClientSecret={pf.flow.clientSecret}
					orderId={id}
					totalWithTip={pf.flow.displayAmount}
					tipCents={pf.flow.tipCents}
					onCancel={pf.cancel}
					onSuccess={pf.onCardSuccess}
				/>
			);

		case "change_due":
			return (
				<ChangeDue
					cashGiven={pf.flow.cashGiven}
					chargedAmount={pf.flow.chargedAmount}
					onDone={pf.onChangeDueDone}
				/>
			);

		default: // "main"
			return (
				<PaymentMainLayout amount={pf.remaining} onBack={pf.cancel}>
					<PaymentOptionButtons
						onCash={pf.startCash}
						onCard={pf.startCard}
						onSplit={pf.startSplit}
						onPayLater={pf.payLater}
						onPrintBill={pf.printBill}
					/>
				</PaymentMainLayout>
			);
	}
}
