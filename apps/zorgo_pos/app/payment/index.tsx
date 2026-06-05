import "../../global.css";
import React from "react";
import { View, Text, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { twMerge } from "tailwind-merge";

import { usePaymentFlow } from "../hooks/usePaymentFlow";
import useCashStore from "@zorgo/native/store/CashStore";
import NoOrder from "./_components/NoOrder";
import TipSelection from "./_components/TipSelection";
import PaymentOptionButtons from "./_components/PaymentOptionButtons";
import AmountPicker from "./_components/AmountPicker";
import CollectingPayment from "./_components/CollectingPayment";
import ChangeDue from "./_components/ChangeDue";
import BackButton from "../components/BackButton";
import SplitAmountPicker from "./_components/SplitAmountPicker";
import { Button } from "@zorgo/native/components";
import type { Charge } from "@zorgo/universal";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

function BreakdownRow({
	label,
	cents,
	green = false,
	violet = false,
}: {
	label: string;
	cents: number;
	green?: boolean;
	violet?: boolean;
}) {
	return (
		<View className="flex-row justify-between opacity-75">
			<Text className="text-base font-bold text-white">{label}</Text>
			<Text
				className={twMerge(
					"text-base font-bold text-white",
					green && "text-emerald-400",
					violet && "text-violet-400",
				)}
			>
				{cents < 0 ? "−" : ""}${(Math.abs(cents) / 100).toFixed(2)}
			</Text>
		</View>
	);
}

function PaymentMainLayout({
	charge,
	amount,
	amountPaid = 0,
	tip = 0,
	onBack,
	children,
}: {
	charge: Charge;
	amount: number;
	amountPaid?: number;
	tip?: number;
	onBack: () => void;
	children: React.ReactNode;
}) {
	const subtotal = charge.subtotal;
	const discount = charge.discount ?? 0;
	const taxAndFees = charge.tax + (charge.service_fee ?? 0);
	const isPartial = amountPaid > 0;

	return (
		<View className="flex-1 bg-primaryBg">
			<BackButton onPress={onBack} />
			<View className="flex-row flex-1 pt-14">
				<View className="flex-1 items-center justify-center px-8">
					<View className="w-full max-w-[280px] gap-1.5">
						<BreakdownRow label="Subtotal" cents={subtotal} />
						{discount > 0 && (
							<BreakdownRow label="Discount" cents={-discount} green />
						)}
						<BreakdownRow label="Tax & fees" cents={taxAndFees} />
						{tip > 0 && (
							<BreakdownRow label="Tip" cents={tip} violet />
						)}
						{isPartial && (
							<BreakdownRow label="Amount paid" cents={-amountPaid} green />
						)}
					</View>
					{isPartial && (
						<Text className="text-white/35 text-[11px] uppercase tracking-widest mb-1">
							Remaining balance
						</Text>
					)}
					<Text className="text-[128px] font-semibold text-white text-center leading-none mt-6">
						${(amount / 100).toFixed(2)}
					</Text>
				</View>

				{React.createElement(KeyboardAvoidingView, {
					behavior: "padding",
					style: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 12, width: "100%" },
				}, children)}
			</View>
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
				<SplitAmountPicker
					remaining={pf.remaining}
					onConfirm={pf.confirmSplitAmount}
					onBack={pf.cancel}
				/>
			);

		case "pick_payment_type":
			return (
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.flow.splitAmount}
					amountPaid={pf.amountPaidTowardOrder}
					onBack={pf.cancel}
				>
					<PaymentOptionButtons
						onCash={() => pf.confirmPaymentType("cash")}
						onCard={() => pf.confirmPaymentType("card")}
						onPayLater={pf.payLater}
					/>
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
					<View className="w-full gap-3">
						<Text className="text-white/60 text-xl text-center">
							Choose a tip amount.
						</Text>
						<TipSelection subtotal={pf.remaining} />
						<Button
							type="action"
							label="Continue"
							onPress={() => void pf.confirmTip()}
							loading={pf.tipLoading}
							style={{ elevation: 10 }}
						/>
					</View>
				</PaymentMainLayout>
			);
		}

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
					orderId={id!}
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
				<PaymentMainLayout
					charge={pf.charge}
					amount={pf.remaining}
					amountPaid={pf.amountPaidTowardOrder}
					onBack={pf.cancel}
				>
					<PaymentOptionButtons
						onCash={pf.startCash}
						onCard={pf.startCard}
						onSplit={pf.startSplit}
						onPayLater={pf.payLater}
						disabled={!pf.canPay}
					/>
				</PaymentMainLayout>
			);
	}
}
