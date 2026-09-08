import { View, Text } from "react-native";
import { twMerge } from "tailwind-merge";
import type { Charge } from "@zorgo/universal";

export function BreakdownRow({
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

export default function PaymentBreakdown({
	charge,
	amount,
	amountPaid = 0,
	tip = 0,
}: {
	charge: Charge;
	amount: number;
	amountPaid?: number;
	tip?: number;
}) {
	const subtotal = charge.subtotal;
	const discount = charge.discount ?? 0;
	const deliveryFee = charge.delivery_fee ?? 0;
	const taxAndFees = charge.tax + (charge.service_fee ?? 0);
	const isPartial = amountPaid > 0;

	return (
		<View className="flex-1 items-center justify-center px-8">
			<View className="w-full max-w-[280px] gap-1.5">
				<BreakdownRow label="Subtotal" cents={subtotal} />
				{discount > 0 && (
					<BreakdownRow label="Discount" cents={-discount} green />
				)}
				{deliveryFee > 0 && (
					<BreakdownRow label="Delivery" cents={deliveryFee} />
				)}
				<BreakdownRow label="Tax & fees" cents={taxAndFees} />
				{tip > 0 && <BreakdownRow label="Tip" cents={tip} violet />}
				{isPartial && (
					<BreakdownRow label="Amount paid" cents={-amountPaid} green />
				)}
			</View>
			{isPartial && (
				<Text className="text-white/35 text-[11px] uppercase tracking-widest mb-1 mt-6">
					Remaining balance
				</Text>
			)}
			<Text className="text-[128px] font-semibold text-white text-center leading-none mt-6">
				${(amount / 100).toFixed(2)}
			</Text>
		</View>
	);
}
