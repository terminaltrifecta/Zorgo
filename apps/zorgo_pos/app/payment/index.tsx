// payment/index.ts for the pos

import "../../global.css";
import { Text, TouchableOpacity, View, Image, Pressable, TextInput } from "react-native";

import { useState, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
import TipSelection from "./_components/TipSelection";
import PaymentCollection from "./_components/PaymentCollection";
import { NavArrowLeft, CreditCardSolid, CashSolid } from "iconoir-react-native";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";
import BackButton from "../components/BackButton";
import { PrinterStore } from "@zorgo/native/store";
import usePrintStore from "@zorgo/native/store/PrinterStore";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { supabase } from "@zorgo/native/utils/supabase";
import useSessionStore from "@zorgo/native/store/SessionStore";
import useCashStore from "@zorgo/native/store/CashStore";
import { DataTransferBoth } from "iconoir-react-native";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

// ── Types ──────────────────────────────────────────────────────────────────

type SplitMode = "percent" | "nway" | "dollar";

interface SplitLeg {
	amount: number; // cents
	method: "cash" | "card" | null;
	paid: boolean;
}

type PaymentState =
	| "awaiting_action"
	| "choose_cash_amount"
	| "tip_selection"
	| "collecting_payment"
	| "cash_payment"
	| "complete"
	| "choose_split_type"
	| "split_leg_payment";


// ── CashPaymentButtons ─────────────────────────────────────────────────────
// how much is the customer paying
function CashPaymentButtons({ total, onAmountSelected }: {
	total: number;
	onAmountSelected: (amount: number) => void;
}) {
	const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
	const [customInput, setCustomInput] = useState("");

	const bills = [100, 500, 1000, 2000, 5000, 10000];
	const roundings = [20, 50];
	const options = new Set<number>();
	options.add(total);
	for (const r of roundings) {
		const rounded = Math.ceil(total / r) * r;
		if (rounded !== total) options.add(rounded);
	}
	for (const bill of bills) {
		options.add(Math.ceil(total / bill) * bill);
	}
	const cashOptions = Array.from(options).sort((a, b) => a - b).slice(0, 5);

	const customCents = Math.round(parseFloat(customInput) * 100);
	const customValid = !isNaN(customCents) && customCents >= total;

	const handleCustomChange = (val: string) => {
		setCustomInput(val);
		setSelectedAmount(null);
	};

	const handlePresetPress = (amount: number) => {
		setSelectedAmount(amount);
		setCustomInput("");
	};

	const effectiveAmount = customValid ? customCents : selectedAmount;

	return (
		<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
			<Text className="text-white text-center text-2xl opacity-75 mb-4">Choose an amount.</Text>

			<View className="flex-row flex-wrap justify-center gap-3 w-3/4 mx-auto">
				{cashOptions.map((amount) => {
					const isSelected = selectedAmount === amount && !customValid;
					return (
						<Pressable
							key={amount}
							onPress={() => handlePresetPress(amount)}
							className={`flex-1 rounded-xl py-8 border-2 items-center justify-center ${isSelected
								? "bg-primary border-primary"
								: "bg-lighterBg border-faintWhite"
								}`}
							style={{ elevation: 10 }}
						>
							<Text className="text-3xl font-semibold text-white">
								{`$${(amount / 100).toFixed(2)}`}
							</Text>
						</Pressable>
					);
				})}

				{/* Custom — input lives inside the button */}
				<Pressable
					className={`flex-1 rounded-xl py-6 border-2 items-center justify-center ${customValid
						? "bg-primary border-primary"
						: "bg-lighterBg border-faintWhite"
						}`}
					style={{ elevation: 10 }}
				>
					<Text className="text-white text-base opacity-60 mb-1">Custom</Text>
					<TextInput
						className="text-white text-3xl font-semibold text-center w-full px-2"
						keyboardType="decimal-pad"
						placeholder="0.00"
						placeholderTextColor="#ffffff55"
						value={customInput}
						onChangeText={handleCustomChange}
					/>
				</Pressable>
			</View>

			{effectiveAmount !== null && (
				<View className="mt-6 items-center">
					<Pressable
						onPress={() => onAmountSelected(effectiveAmount)}
						className="bg-primary rounded-xl px-12 py-4"
					>
						<Text className="text-white text-xl font-semibold">
							Confirm ${(effectiveAmount / 100).toFixed(2)}
						</Text>
					</Pressable>
				</View>
			)}
		</SafeAreaProvider>
	);
}


// ── PaymentOptionButtons ───────────────────────────────────────────────────
// cash or card for you sir
function PaymentOptionButtons({
	handleCashPayment,
	handleProceedToPayment,
	handleSplitPayment,
}: {
	handleCashPayment: any;
	handleProceedToPayment: () => void;
	handleSplitPayment: () => void;
}) {
	return (
		<>
			<Pressable
				className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
				onPress={handleCashPayment}
				style={{ elevation: 10 }}
			>
				<CashSolid color="white" width={30} height={30} />
				<Text className="text-white text-xl font-semibold">
					Pay with Cash
				</Text>
			</Pressable>

			<Pressable
				className="bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
				onPress={handleProceedToPayment}
				style={{ elevation: 10 }}
			>
				<CreditCardSolid color="white" width={30} height={30} />
				<Text className="text-primaryText text-xl font-semibold">
					Pay with Card
				</Text>
			</Pressable>

			<Pressable
				className="rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
				onPress={handleSplitPayment}
				style={{ elevation: 10 }}
			>
				<DataTransferBoth color="white" width={30} height={30} />
				<Text className="text-primaryText text-xl font-semibold">
					Split Payment
				</Text>
			</Pressable>
		</>
	);
}


// ── SplitTypeSelector ──────────────────────────────────────────────────────
function SplitTypeSelector({ total, onConfirm }: {
	total: number;
	onConfirm: (legs: SplitLeg[]) => void;
}) {
	const [mode, setMode] = useState<SplitMode>("nway");
	const [nWay, setNWay] = useState(2);
	const [percents, setPercents] = useState<string[]>(["50", "50"]);
	const [dollars, setDollars] = useState<string[]>(["", ""]);

	const addSplit = () => {
		setPercents(p => [...p, "0"]);
		setDollars(d => [...d, ""]);
	};

	const removeSplit = (i: number) => {
		setPercents(p => p.filter((_, idx) => idx !== i));
		setDollars(d => d.filter((_, idx) => idx !== i));
	};

	const legs = useMemo((): SplitLeg[] => {
		if (mode === "nway") {
			const each = Math.floor(total / nWay);
			const remainder = total - each * nWay;
			return Array.from({ length: nWay }, (_, i) => ({
				amount: each + (i === nWay - 1 ? remainder : 0),
				method: null,
				paid: false,
			}));
		}
		if (mode === "percent") {
			const pcts = percents.map(p => parseFloat(p) || 0);
			return pcts.map(pct => ({
				amount: Math.round((pct / 100) * total),
				method: null,
				paid: false,
			}));
		}
		// dollar
		const amounts = dollars.map(d => Math.round((parseFloat(d) || 0) * 100));
		return amounts.map(a => ({ amount: a, method: null, paid: false }));
	}, [mode, nWay, percents, dollars, total]);

	const legsTotal = legs.reduce((s, l) => s + l.amount, 0);
	const percentSum = percents.reduce((s, p) => s + (parseFloat(p) || 0), 0);

	const valid =
		legs.length >= 2 &&
		legs.every(l => l.amount > 0) &&
		(mode === "dollar"
			? legsTotal === total
			: mode === "percent"
				? Math.abs(percentSum - 100) < 0.01
				: true);

	return (
		<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
			<Text className="text-white text-2xl font-semibold text-center mb-6">
				Split ${(total / 100).toFixed(2)}
			</Text>

			{/* Mode tabs */}
			<View className="flex-row justify-center gap-3 mb-6">
				{(["nway", "percent", "dollar"] as SplitMode[]).map(m => (
					<Pressable
						key={m}
						onPress={() => setMode(m)}
						className={`rounded-xl px-5 py-2 border-2 ${mode === m ? "bg-primary border-primary" : "bg-lighterBg border-faintWhite"}`}
					>
						<Text className="text-white font-semibold">
							{m === "nway" ? "Split N ways" : m === "percent" ? "By %" : "By $"}
						</Text>
					</Pressable>
				))}
			</View>

			{/* N-way */}
			{mode === "nway" && (
				<View className="items-center gap-4">
					<Text className="text-white opacity-75">Number of ways</Text>
					<View className="flex-row items-center gap-6">
						<Pressable
							onPress={() => setNWay(n => Math.max(2, n - 1))}
							className="bg-lighterBg border-2 border-faintWhite rounded-full w-12 h-12 items-center justify-center"
						>
							<Text className="text-white text-2xl">−</Text>
						</Pressable>
						<Text className="text-white text-4xl font-semibold">{nWay}</Text>
						<Pressable
							onPress={() => setNWay(n => Math.min(8, n + 1))}
							className="bg-lighterBg border-2 border-faintWhite rounded-full w-12 h-12 items-center justify-center"
						>
							<Text className="text-white text-2xl">+</Text>
						</Pressable>
					</View>
					{legs.map((l, i) => (
						<Text key={i} className="text-white opacity-60">
							Part {i + 1}: ${(l.amount / 100).toFixed(2)}
						</Text>
					))}
				</View>
			)}

			{/* Percent */}
			{mode === "percent" && (
				<View className="items-center gap-3">
					{percents.map((pct, i) => (
						<View key={i} className="flex-row items-center gap-3">
							<Text className="text-white opacity-60 w-16 text-right">Part {i + 1}</Text>
							<TextInput
								className="bg-lighterBg text-white text-xl text-center rounded-xl px-4 py-2 w-28 border-2 border-faintWhite"
								keyboardType="decimal-pad"
								value={pct}
								onChangeText={v => setPercents(p => p.map((x, idx) => idx === i ? v : x))}
							/>
							<Text className="text-white opacity-60">
								% = ${(legs[i].amount / 100).toFixed(2)}
							</Text>
							{percents.length > 2 && (
								<Pressable onPress={() => removeSplit(i)}>
									<Text className="text-red-400 text-xl px-2">✕</Text>
								</Pressable>
							)}
						</View>
					))}
					<Text className={`text-base mt-1 ${Math.abs(percentSum - 100) < 0.01 ? "text-green-400" : "text-red-400"}`}>
						Total: {percentSum.toFixed(1)}%
					</Text>
					<Pressable onPress={addSplit} className="mt-2">
						<Text className="text-primary text-base">+ Add split</Text>
					</Pressable>
				</View>
			)}

			{/* Dollar */}
			{mode === "dollar" && (
				<View className="items-center gap-3">
					{dollars.map((d, i) => (
						<View key={i} className="flex-row items-center gap-3">
							<Text className="text-white opacity-60 w-16 text-right">Part {i + 1}</Text>
							<TextInput
								className="bg-lighterBg text-white text-xl text-center rounded-xl px-4 py-2 w-28 border-2 border-faintWhite"
								keyboardType="decimal-pad"
								placeholder="0.00"
								placeholderTextColor="#ffffff55"
								value={d}
								onChangeText={v => setDollars(p => p.map((x, idx) => idx === i ? v : x))}
							/>
							{dollars.length > 2 && (
								<Pressable onPress={() => removeSplit(i)}>
									<Text className="text-red-400 text-xl px-2">✕</Text>
								</Pressable>
							)}
						</View>
					))}
					<Text className={`text-base mt-1 ${legsTotal === total ? "text-green-400" : "text-red-400"}`}>
						${(legsTotal / 100).toFixed(2)} of ${(total / 100).toFixed(2)}
					</Text>
					<Pressable onPress={addSplit} className="mt-2">
						<Text className="text-primary text-base">+ Add split</Text>
					</Pressable>
				</View>
			)}

			{/* Confirm */}
			{valid && (
				<View className="mt-8 items-center">
					<Pressable
						onPress={() => onConfirm(legs)}
						className="bg-primary rounded-xl px-12 py-4"
					>
						<Text className="text-white text-xl font-semibold">Start collecting</Text>
					</Pressable>
				</View>
			)}
		</SafeAreaProvider>
	);
}


// ── SplitLegHeader ─────────────────────────────────────────────────────────
function SplitLegHeader({ legs, currentIndex }: { legs: SplitLeg[]; currentIndex: number }) {
	return (
		<View className="flex-row justify-center gap-2 mb-4">
			{legs.map((leg, i) => (
				<View
					key={i}
					className={`rounded-full px-3 py-1 border ${i < currentIndex
						? "bg-green-600 border-green-600"
						: i === currentIndex
							? "bg-primary border-primary"
							: "bg-lighterBg border-faintWhite"
						}`}
				>
					<Text className="text-white text-sm font-semibold">
						{i < currentIndex ? "✓" : `$${(leg.amount / 100).toFixed(2)}`}
					</Text>
				</View>
			))}
		</View>
	);
}


// ── Payment (main) ─────────────────────────────────────────────────────────
export default function Payment() {
	const branding = useBrandingStore((state) => state.branding);
	const router = useRouter();
	const params = useLocalSearchParams<{ orderId?: string }>();

	const orderId = params.orderId ? parseInt(params.orderId) : undefined;

	const selectedTip = useCartStore((state) => state.selectedTip) || 0;
	const [cashPaid, setCashPaid] = useState<number | null>(null);

	// Split state
	const [splitLegs, setSplitLegs] = useState<SplitLeg[]>([]);
	const [splitLegIndex, setSplitLegIndex] = useState(0);
	const [splitCashPaid, setSplitCashPaid] = useState<number | null>(null);

	const currentLeg = splitLegs[splitLegIndex] ?? null;

	const orders = useOrderStore((state) => state.orders);
	const order = orderId
		? orders.find((o) => o.order_id === orderId)
		: undefined;

	const subtotal = useMemo(() => {
		if (order) return calculateOrderTotal(order);
		return 0;
	}, [order]);

	const taxRate = 0.06;
	const tax = Math.round(subtotal * taxRate);
	const totalWithTax = subtotal + tax;
	const totalWithTip = totalWithTax + selectedTip;

	const [pageState, setPageState] = useState<PaymentState>("awaiting_action");

	console.log(`[Payment] render — pageState=${pageState} orderId=${orderId} splitLegIndex=${splitLegIndex} splitLegs=${splitLegs.length} currentLeg=${JSON.stringify(currentLeg)}`);

	// ── Handlers ─────────────────────────────────────────────────────────────

	const handleCancel = () => {
		console.log(`[Payment] handleCancel — pageState=${pageState}`);
		if (pageState === "collecting_payment") {
			setPageState("tip_selection");
		} else {
			router.back();
		}
	};

	const handleCardPayment = () => {
		if (!orderId) {
			console.error("[Payment] handleCardPayment — no orderId, aborting");
			return;
		}
		console.log(`[Payment] handleCardPayment — orderId=${orderId}, transitioning to collecting_payment`);
		setPageState("collecting_payment");
	};

	const handleCashPayment = async (amountPaid: number) => {
		console.log(`[Payment] handleCashPayment — amountPaid=${amountPaid} orderId=${orderId}`);
		setCashPaid(amountPaid);
		setPageState("cash_payment");
		PrinterStore.getState().openRegister();

		try {
			const headers = await useSessionStore.getState().getAuthHeaders();

			const res = await fetch(`${API_BASE_URL}/cash-charge`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					orderId,
					amount: Math.min(amountPaid, subtotal),
					sessionId: useCashStore.getState().activeSessionId,
				}),
			});

			const data = await res.json();

			if (!res.ok) throw new Error("Failed to charge cash");

			const chargeAmount = Math.min(amountPaid, subtotal);
			const chargeTax = Math.floor(chargeAmount * 0.06);
			useCashStore.getState().appendCharge({
				id: data.chargeId,
				order_id: orderId,
				total: chargeAmount + chargeTax,
				subtotal: chargeAmount,
				tax: chargeTax,
				tip: 0,
				discount: 0,
				service_fee: 0,
				charge_status: 1,
				payment_method: "cash",
				created_at: new Date(),
			});
		} catch (error) {
			console.error("Failed to charge cash:", error);
		}
	};

	const handleSplitPayment = () => {
		console.log(`[Payment] handleSplitPayment — transitioning to choose_split_type`);
		setPageState("choose_split_type");
	};

	const handleSplitConfirmed = (legs: SplitLeg[]) => {
		console.log(`[Payment] handleSplitConfirmed — legs=${legs.length}`, legs.map((l, i) => `leg${i}: $${(l.amount / 100).toFixed(2)}`));
		setSplitLegs(legs);
		setSplitLegIndex(0);
		setSplitCashPaid(null);
		setPageState("split_leg_payment");
	};

	const advanceSplitLeg = () => {
		const next = splitLegIndex + 1;
		console.log(`[Payment] advanceSplitLeg — current=${splitLegIndex} next=${next} total=${splitLegs.length}`);
		if (next >= splitLegs.length) {
			console.log(`[Payment] advanceSplitLeg — all legs complete, resetting order and navigating to /menu`);
			useCartStore.getState().resetOrder();
			router.replace("/menu");
		} else {
			console.log(`[Payment] advanceSplitLeg — advancing to leg ${next}`);
			setSplitLegIndex(next);
			setSplitCashPaid(null);
		}
	};

	const handleSplitCashPayment = async (amountPaid: number) => {
		if (!currentLeg || !orderId) {
			console.log(`[Payment] handleSplitCashPayment — SKIPPED (no currentLeg or orderId)`);
			return;
		}
		console.log(`[Payment] handleSplitCashPayment — leg=${splitLegIndex} amount=${currentLeg.amount} amountPaid=${amountPaid} orderId=${orderId}`);
		setSplitCashPaid(amountPaid);
		PrinterStore.getState().openRegister();

		try {
			const headers = await useSessionStore.getState().getAuthHeaders();
			const res = await fetch(`${API_BASE_URL}/cash-charge`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					orderId,
					amount: currentLeg.amount,
					sessionId: useCashStore.getState().activeSessionId,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error("Failed to charge cash");

			const chargeTax = Math.floor(currentLeg.amount * 0.06);
			useCashStore.getState().appendCharge({
				id: data.chargeId,
				order_id: orderId,
				total: currentLeg.amount + chargeTax,
				subtotal: currentLeg.amount,
				tax: chargeTax,
				tip: 0,
				discount: 0,
				service_fee: 0,
				charge_status: 1,
				payment_method: "cash",
				created_at: new Date(),
			});
		} catch (e) {
			console.error("Split cash charge failed:", e);
		}
	};

	// ── Guards ────────────────────────────────────────────────────────────────

	if (!orderId) {
		return (
			<SafeAreaProvider className="flex-1 bg-white justify-center items-center">
				<Text className="text-xl text-[rgb(75,75,100)] text-center mb-4">
					No order found.
				</Text>
				<TouchableOpacity
					className="bg-primary p-4 px-8 rounded-[18px]"
					onPress={() => router.back()}
				>
					<Text className="text-primaryText font-semibold text-lg">
						Go Back
					</Text>
				</TouchableOpacity>
			</SafeAreaProvider>
		);
	}

	// ── Render: card payment ──────────────────────────────────────────────────

	if (pageState === "collecting_payment") {
		return (
			<PaymentCollection
				key="standard"
				orderId={orderId}
				totalAmount={totalWithTip}
				onCancel={handleCancel}
			/>
		);
	}

	// ── Render: standard cash change screen ───────────────────────────────────

	if (pageState === "cash_payment" && cashPaid !== null) {
		const change = cashPaid - totalWithTax;
		return (
			<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
				<BackButton onPress={() => setPageState("awaiting_action")} />
				<View className="flex-1 justify-center items-center gap-6">
					<Text className="text-white text-2xl opacity-75">Change Due</Text>
					<Text className="text-white font-semibold" style={{ fontSize: 128 }}>
						${(change / 100).toFixed(2)}
					</Text>
					<View className="flex-row gap-8">
						<Pressable
							className="bg-primary rounded-xl px-12 py-4"
							onPress={() => {
								useCartStore.getState().resetOrder();
								router.replace("/menu");
							}}
						>
							<Text className="text-white text-xl font-semibold">Done</Text>
						</Pressable>
					</View>
				</View>
			</SafeAreaProvider>
		);
	}

	// ── Render: split type selector ───────────────────────────────────────────

	if (pageState === "choose_split_type") {
		return (
			<SafeAreaProvider className="flex-1" style={{ backgroundColor: "#32323C" }}>
				<BackButton onPress={() => setPageState("awaiting_action")} />
				<SplitTypeSelector total={totalWithTax} onConfirm={handleSplitConfirmed} />
			</SafeAreaProvider>
		);
	}

	// ── Render: active split leg ──────────────────────────────────────────────

	if (pageState === "split_leg_payment" && currentLeg) {
		const legLabel = `Part ${splitLegIndex + 1} of ${splitLegs.length}`;

		// Sub-state: change screen for a completed cash leg
		if (splitCashPaid !== null) {
			const change = splitCashPaid - currentLeg.amount;
			return (
				<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
					<SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
					<Text className="text-white text-center opacity-60 mb-2">{legLabel}</Text>
					<View className="flex-1 justify-center items-center gap-6">
						<Text className="text-white text-2xl opacity-75">Change Due</Text>
						<Text className="text-white font-semibold" style={{ fontSize: 96 }}>
							${(change / 100).toFixed(2)}
						</Text>
						<Pressable className="bg-primary rounded-xl px-12 py-4" onPress={advanceSplitLeg}>
							<Text className="text-white text-xl font-semibold">
								{splitLegIndex + 1 < splitLegs.length ? "Next part →" : "Done"}
							</Text>
						</Pressable>
					</View>
				</SafeAreaProvider>
			);
		}

		// Sub-state: cash amount picker for this leg
		if (currentLeg.method === "cash") {
			return (
				<SafeAreaProvider className="flex-1" style={{ backgroundColor: "#32323C" }}>
					<SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
					<Text className="text-white text-center opacity-60 mb-2">{legLabel}</Text>
					<CashPaymentButtons
						key={`split-cash-${splitLegIndex}`}
						total={currentLeg.amount}
						onAmountSelected={handleSplitCashPayment}
					/>
				</SafeAreaProvider>
			);
		}

		// Sub-state: card reader for this leg
		if (currentLeg.method === "card") {
			return (
				<PaymentCollection
					key={`split-leg-${splitLegIndex}`}
					orderId={orderId}
					totalAmount={currentLeg.amount}
					onCancel={() => {
						console.log(`[Payment] split card onCancel — leg=${splitLegIndex}, resetting method to null`);
						setSplitLegs(legs =>
							legs.map((l, i) => i === splitLegIndex ? { ...l, method: null } : l)
						);
					}}
					onComplete={advanceSplitLeg}
				/>
			);
		}

		// Sub-state: choose cash or card for this leg
		return (
			<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
				<BackButton
					onPress={() => {
						if (splitLegIndex === 0) {
							console.log(`[Payment] split method-chooser back — leg=0, going back to choose_split_type`);
							setPageState("choose_split_type");
						} else {
							const prev = splitLegIndex - 1;
							console.log(`[Payment] split method-chooser back — leg=${splitLegIndex}, going back to leg ${prev}`);
							setSplitLegs(legs =>
								legs.map((l, i) => i === prev ? { ...l, method: null, paid: false } : l)
							);
							setSplitLegIndex(prev);
							setSplitCashPaid(null);
						}
					}}
				/>
				<SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
				<View className="flex-1 justify-center items-center gap-4">
					<Text className="text-white text-center opacity-60 text-lg mb-2">{legLabel}</Text>
					<Text className="text-white font-semibold" style={{ fontSize: 72 }}>
						${(currentLeg.amount / 100).toFixed(2)}
					</Text>
					<View className="flex-row gap-4 mt-4">
						<Pressable
							className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
							onPress={() => {
								console.log(`[Payment] split method-chooser — leg=${splitLegIndex} selected CASH amount=${currentLeg.amount}`);
								setSplitLegs(legs =>
									legs.map((l, i) => i === splitLegIndex ? { ...l, method: "cash" } : l)
								);
							}}
							style={{ elevation: 10 }}
						>
							<CashSolid color="white" width={28} height={28} />
							<Text className="text-white text-xl font-semibold">Cash</Text>
						</Pressable>
						<Pressable
							className="bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
							onPress={() => {
								console.log(`[Payment] split method-chooser — leg=${splitLegIndex} selected CARD amount=${currentLeg.amount}`);
								setSplitLegs(legs =>
									legs.map((l, i) => i === splitLegIndex ? { ...l, method: "card" } : l)
								);
							}}
							style={{ elevation: 10 }}
						>
							<CreditCardSolid color="white" width={28} height={28} />
							<Text className="text-white text-xl font-semibold">Card</Text>
						</Pressable>
					</View>
				</View>
			</SafeAreaProvider>
		);
	}

	// ── Render: awaiting_action (default) ─────────────────────────────────────

	return (
		<SafeAreaProvider
			className="flex-1 p-8"
			style={{ backgroundColor: "#32323C" }}
		>
			<BackButton onPress={handleCancel} />

			<View className="gap-4 flex-1 justify-end">
				<Text className="text-[128px] font-semibold text-white text-center">
					${(totalWithTax / 100).toFixed(2)}
				</Text>
			</View>

			<View className="flex-row gap-4 p-4 items-start border-faintWhite justify-center flex-1">
				{pageState === "awaiting_action" && (
					<PaymentOptionButtons
						handleCashPayment={() => setPageState("choose_cash_amount")}
						handleProceedToPayment={handleCardPayment}
						handleSplitPayment={handleSplitPayment}
					/>
				)}
				{pageState === "choose_cash_amount" && (
					<CashPaymentButtons total={totalWithTax} onAmountSelected={handleCashPayment} />
				)}
			</View>
		</SafeAreaProvider>
	);
}