// payment/index.ts for the pos

import "../../global.css";
import {
	Text,
	TouchableOpacity,
	View,
	Image,
	Pressable,
	TextInput,
	ActivityIndicator,
	Alert,
	Animated,
	Keyboard,
} from "react-native";
import Slider from "@react-native-community/slider";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import type { Order } from "@zorgo/universal";
import { calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
import StripeStore from "@zorgo/native/store/StripeStore";
import TipSelection from "./_components/TipSelection";
import PaymentCollection from "./_components/PaymentCollection";
import { NavArrowLeft, CreditCardSolid, CashSolid, Clock } from "iconoir-react-native";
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
import { KeyboardAvoidingView } from "react-native";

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
	| "split_leg_payment"
	| "partial_cash_pending"

function equalPercents(n: number): number[] {
	if (n <= 0) return [];
	const base = Math.floor(100 / n);
	let rem = 100 - base * n;
	return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

function redistributePercents(pcts: number[], changedIndex: number, newValue: number): number[] {
	const n = pcts.length;
	const v = Math.max(0, Math.min(100, Math.round(newValue)));
	const others = n - 1;
	if (others <= 0) return [v];
	const remaining = 100 - v;
	const out = new Array<number>(n).fill(0);
	out[changedIndex] = v;
	const base = Math.floor(remaining / others);
	let leftover = remaining - base * others;
	for (let j = 0; j < n; j++) {
		if (j === changedIndex) continue;
		out[j] = base + (leftover > 0 ? 1 : 0);
		if (leftover > 0) leftover--;
	}
	return out;
}

function equalSplitCents(totalCents: number, n: number): number[] {
	if (n <= 0) return [];
	const each = Math.floor(totalCents / n);
	const remainder = totalCents - each * n;
	return Array.from({ length: n }, (_, i) => each + (i === n - 1 ? remainder : 0));
}

/** Expo Router may pass search params as `string | string[]`. */
function parseOrderIdParam(
	raw: string | string[] | undefined,
): number | undefined {
	if (raw == null) return undefined;
	const s = Array.isArray(raw) ? raw[0] : raw;
	if (s === undefined || s === "") return undefined;
	const n = parseInt(String(s), 10);
	return Number.isFinite(n) && n > 0 ? n : undefined;
}


// ── CashPaymentButtons ─────────────────────────────────────────────────────
// how much is the customer paying
function CashPaymentButtons({ total, onAmountSelected }: {
	total: number;
	onAmountSelected: (amount: number) => void;
}) {
	const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
	const [customInput, setCustomInput] = useState("");
	const inputRef = useRef<TextInput>(null);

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
	const customValid = !isNaN(customCents) && customCents > 0;


	const handleCustomChange = (val: string) => {
		// strip non-numeric except first decimal point
		const sanitized = val
			.replace(/[^0-9.]/g, "")
			.replace(/(\..*?)\..*/g, "$1") // only one decimal
			.replace(/(\.\d{2})\d+/g, "$1"); // max 2 decimal places
		setCustomInput(sanitized);
		setSelectedAmount(null);
	};

	const handlePresetPress = (amount: number) => {
		setSelectedAmount(amount);
		setCustomInput("");
	};

	const effectiveAmount = customValid ? customCents : selectedAmount;
	const isPartial = effectiveAmount !== null && effectiveAmount < total;



	return (
		<KeyboardAvoidingView behavior="height" className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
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
					onPress={() => inputRef.current?.focus()}
				>
					<Text className="text-white text-base opacity-60 mb-1">Custom</Text>
					<TextInput
						ref={inputRef}
						className="text-white text-3xl font-semibold text-center w-full px-2"
						keyboardType="numeric"
						placeholder="0.00"
						placeholderTextColor="#ffffff55"
						value={customInput}
						onChangeText={handleCustomChange}
					/>
				</Pressable>
			</View>

			{effectiveAmount !== null && (
				<View className="mt-6 items-center">
					<Pressable onPress={() => onAmountSelected(effectiveAmount)}>
						<Text>
							{isPartial
								? `Pay $${(effectiveAmount / 100).toFixed(2)} (partial)`
								: `Confirm $${(effectiveAmount / 100).toFixed(2)}`}
						</Text>
					</Pressable>
				</View>
			)}
		</KeyboardAvoidingView>
	);
}

function PaymentOptionButton({ text, onPress, icon }: { text: string, onPress: () => void, icon: React.ReactNode }) {
	return (
		<Pressable
			className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
			onPress={onPress}
			style={{ elevation: 10 }}
		>
			{icon}
			<Text className="text-white text-xl font-semibold">
				{text}
			</Text>
		</Pressable>
	)
}

// ── PaymentOptionButtons ───────────────────────────────────────────────────
// cash or card for you sir
function PaymentOptionButtons({
	handleCashPayment,
	handleProceedToPayment,
	handleSplitPayment,
	cardIntentLoading,
	onPayLater,
}: {
	handleCashPayment: any;
	handleProceedToPayment: () => void;
	handleSplitPayment: () => void;
	cardIntentLoading?: boolean;
	onPayLater: () => void;
}) {
	return (
		<>
			<PaymentOptionButton text="Pay with Cash" onPress={handleCashPayment} icon={<CashSolid color="white" width={30} height={30} />} />
			<PaymentOptionButton text="Pay with Card" onPress={handleProceedToPayment} icon={cardIntentLoading ? <ActivityIndicator color="white" size="small" /> : <CreditCardSolid color="white" width={30} height={30} />} />
			<PaymentOptionButton text="Pay later" onPress={onPayLater} icon={<Clock color="white" width={30} height={30} />} />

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
	const [percents, setPercents] = useState<number[]>(() => equalPercents(2));
	const [dollarCents, setDollarCents] = useState<number[]>(() => equalSplitCents(total, 2));

	const DOLLAR_STEP = 25;

	const addSplit = () => {
		setPercents(p => equalPercents(p.length + 1));
		setDollarCents(d => equalSplitCents(total, d.length + 1));
	};

	const removeSplit = (i: number) => {
		setPercents(p => equalPercents(p.filter((_, idx) => idx !== i).length));
		setDollarCents(d => equalSplitCents(total, d.filter((_, idx) => idx !== i).length));
	};

	const handlePercentSlider = (index: number, value: number) => {
		setPercents(p => redistributePercents(p, index, value));
	};

	const adjustDollarLeg = (index: number, delta: number) => {
		setDollarCents(prev =>
			prev.map((c, idx) => (idx === index ? Math.max(0, c + delta) : c))
		);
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
			return percents.map(pct => ({
				amount: Math.round((pct / 100) * total),
				method: null,
				paid: false,
			}));
		}
		return dollarCents.map(a => ({ amount: a, method: null, paid: false }));
	}, [mode, nWay, percents, dollarCents, total]);

	const legsTotal = legs.reduce((s, l) => s + l.amount, 0);
	const dollarAllocated = dollarCents.reduce((s, c) => s + c, 0);
	const dollarRemaining = total - dollarAllocated;

	const valid =
		legs.length >= 2 &&
		legs.every(l => l.amount > 0) &&
		(mode === "dollar" ? legsTotal === total : true);

	const poolColorClass =
		dollarRemaining === 0
			? "text-green-400"
			: dollarRemaining < 0
				? "text-red-400"
				: "text-white opacity-60";

	return (
		<View className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
			<View className="gap-4 flex-1 justify-end items-center w-full">
				<Text className="text-white text-center opacity-75 text-lg">Splitting</Text>
				<Text className="text-[128px] font-semibold text-white text-center">
					${(total / 100).toFixed(2)}
				</Text>
			</View>

			<View className="flex-row gap-4 p-4 items-start border-faintWhite justify-center flex-1 min-h-0">
				<View className="flex-1 flex-col gap-4 items-stretch justify-end max-w-3xl w-full self-center">
					{/* Mode tabs */}
					<View className="flex-row justify-center gap-3 flex-wrap">
						{(["nway"] as SplitMode[]).map(m => (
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
							<View className="flex-row flex-wrap justify-center gap-2">
								{legs.map((l, i) => (
									<View
										key={i}
										className="rounded-full px-4 py-2 bg-lighterBg border-2 border-faintWhite"
									>
										<Text className="text-white font-semibold">
											Part {i + 1}  ${(l.amount / 100).toFixed(2)}
										</Text>
									</View>
								))}
							</View>
						</View>
					)}

					{/* Percent */}
					{mode === "percent" && (
						console.log("UHGHIDFHIJDFIIHH MODE PERCENT"),
						<View className="gap-3 w-full">
							{percents.map((pct, i) => (
								<View key={i} className="w-full flex-row items-center gap-3">
									<View className="bg-lighterBg rounded-xl px-4 py-2 flex-shrink">
										<Text className="text-white font-semibold">
											Part {i + 1}  {pct}%  =  ${(legs[i].amount / 100).toFixed(2)}
										</Text>
									</View>
									<Slider
										style={{ flex: 1, minWidth: 80, height: 40 }}
										minimumValue={0}
										maximumValue={100}
										step={1}
										value={pct}
										onValueChange={v => handlePercentSlider(i, v)}
										minimumTrackTintColor="#ffffffcc"
										maximumTrackTintColor="#ffffff33"
										thumbTintColor="#fff"
									/>
									{percents.length > 2 && (
										<Pressable onPress={() => removeSplit(i)}>
											<View className="bg-red-900 border border-red-600 rounded-full px-3 py-1">
												<Text className="text-white font-semibold text-sm">✕</Text>
											</View>
										</Pressable>
									)}
								</View>
							))}
							<Pressable onPress={addSplit} className="w-full bg-lighterBg border-2 border-faintWhite rounded-xl py-3 mt-1">
								<Text className="text-white font-semibold text-center">+ Add split</Text>
							</Pressable>
						</View>
					)}

					{/* Dollar */}
					{mode === "dollar" && (
						<View className="gap-3 w-full">
							<Text className={`text-center text-lg font-semibold ${poolColorClass}`}>
								${(Math.abs(dollarRemaining) / 100).toFixed(2)} {dollarRemaining < 0 ? "over" : "remaining"}
							</Text>
							{dollarCents.map((cents, i) => (
								<View key={i} className="flex-row items-center gap-3 justify-center flex-wrap">
									<Pressable
										onPress={() => adjustDollarLeg(i, -DOLLAR_STEP)}
										className="rounded-full w-10 h-10 bg-lighterBg border-2 border-faintWhite items-center justify-center"
									>
										<Text className="text-white text-xl">−</Text>
									</Pressable>
									<Text className="text-white font-semibold text-lg min-w-[100px] text-center">
										Part {i + 1}  ${(cents / 100).toFixed(2)}
									</Text>
									<Pressable
										onPress={() => adjustDollarLeg(i, DOLLAR_STEP)}
										className="rounded-full w-10 h-10 bg-lighterBg border-2 border-faintWhite items-center justify-center"
									>
										<Text className="text-white text-xl">+</Text>
									</Pressable>
									{dollarCents.length > 2 && (
										<Pressable onPress={() => removeSplit(i)}>
											<View className="bg-red-900 border border-red-600 rounded-full px-3 py-1">
												<Text className="text-white font-semibold text-sm">✕</Text>
											</View>
										</Pressable>
									)}
								</View>
							))}
							<Pressable onPress={addSplit} className="w-full bg-lighterBg border-2 border-faintWhite rounded-xl py-3 mt-1">
								<Text className="text-white font-semibold text-center">+ Add split</Text>
							</Pressable>
						</View>
					)}

					{/* Confirm */}
					{valid && (
						<View className="mt-2 items-center">
							<Pressable
								onPress={() => onConfirm(legs)}
								className="bg-primary rounded-xl px-12 py-4"
							>
								<Text className="text-white text-xl font-semibold">Start collecting</Text>
							</Pressable>
						</View>
					)}
				</View>
			</View>
		</View>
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
	const params = useLocalSearchParams<{
		orderId?: string | string[];
	}>();

	const orderId = parseOrderIdParam(params.orderId);

	const selectedTip = useCartStore((state) => state.selectedTip) || 0;
	const [cashPaid, setCashPaid] = useState<number | null>(null);
	const [cardClientSecret, setCardClientSecret] = useState<string | null>(null);
	const [splitCardClientSecret, setSplitCardClientSecret] = useState<string | null>(null);
	const [cardIntentLoading, setCardIntentLoading] = useState(false);
	const [splitCardIntentLoading, setSplitCardIntentLoading] = useState(false);
	const [promoPricing, setPromoPricing] = useState<{
		discount: number;
		name?: string;
	}>({ discount: 0 });
	const [totalCashCollected, setTotalCashCollected] = useState(0);
	const [partialCashPaid, setPartialCashPaid] = useState<number>(0); // cumulative cents paid so far
	// Split state
	const [splitLegs, setSplitLegs] = useState<SplitLeg[]>([]);
	const [splitLegIndex, setSplitLegIndex] = useState(0);
	const [splitCashPaid, setSplitCashPaid] = useState<number | null>(null);

	const currentLeg = splitLegs[splitLegIndex] ?? null;

	const orders = useOrderStore((state) => state.orders);
	const orderFromStore = orderId
		? orders.find((o) => o.order_id === orderId)
		: undefined;

	const [fetchedOrder, setFetchedOrder] = useState<Order | undefined>();
	const [orderHydrateDone, setOrderHydrateDone] = useState(false);

	const keyboardOffset = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		const show = Keyboard.addListener("keyboardDidShow", (e) => {
			Animated.timing(keyboardOffset, {
				toValue: -e.endCoordinates.height,
				duration: 250,
				useNativeDriver: true,
			}).start();
		});
		const hide = Keyboard.addListener("keyboardDidHide", () => {
			Animated.timing(keyboardOffset, {
				toValue: 0,
				duration: 250,
				useNativeDriver: true,
			}).start();
		});
		return () => { show.remove(); hide.remove(); };
	}, []);

	// Always load the order from the server for payment. The in-memory list can be
	// incomplete (e.g. optimistic create without subtotal, or partial realtime rows),
	// which previously short-circuited here and produced $0.00 totals.
	useEffect(() => {
		if (!orderId) {
			setFetchedOrder(undefined);
			setOrderHydrateDone(false);
			return;
		}
		let cancelled = false;
		setOrderHydrateDone(false);
		setFetchedOrder(undefined);
		useOrderStore
			.getState()
			.buildOrderObjects([orderId])
			.then((rows) => {
				if (!cancelled) {
					setFetchedOrder(rows[0]);
				}
			})
			.catch(() => {
				if (!cancelled) {
					setFetchedOrder(undefined);
				}
			})
			.finally(() => {
				if (!cancelled) {
					setOrderHydrateDone(true);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [orderId]);

	const order = fetchedOrder ?? orderFromStore;

	// Prefer a positive DB subtotal; `subtotal: 0` is still a number, so `??`
	// would skip line-item math and wrongly show $0.00.
	const fullOrderSubtotal = useMemo(() => {
		if (!order) return 0;
		const computed = calculateOrderTotal(order);
		const db = order.subtotal;
		if (db != null && db > 0) return db;
		return computed || db || 0;
	}, [order]);

	// Pre-tax amount already collected via successful charges.
	// Mirrors create-payment-intent.ts: amountPaid = sum(charge_status===1 charge.subtotal)
	const paidSubtotal = useMemo(
		() =>
			(order?.charges ?? [])
				.filter((c) => c.charge_status === 1)
				.reduce((sum, c) => sum + (c.subtotal || 0), 0),
		[order],
	);

	// Remaining pre-tax amount (before promotion discount). For unpaid orders this equals fullOrderSubtotal.
	const remainingSubtotal = Math.max(0, fullOrderSubtotal - paidSubtotal);

	useEffect(() => {
		if (!order || remainingSubtotal <= 0) {
			setPromoPricing({ discount: 0 });
			return;
		}
		let cancelled = false;
		return () => {
			cancelled = true;
		};
	}, [
		order?.order_id,
		order?.promo_code,
		order?.location_id,
		remainingSubtotal,
	]);


	const taxRate = 0.06;
	const tax = Math.round(remainingSubtotal * taxRate);
	const totalWithTax = remainingSubtotal + tax;
	const totalWithTip = totalWithTax + selectedTip;

	const [pageState, setPageState] = useState<PaymentState>("awaiting_action");

	console.log(`[Payment] render — pageState=${pageState} orderId=${orderId} splitLegIndex=${splitLegIndex} splitLegs=${splitLegs.length} currentLeg=${JSON.stringify(currentLeg)}`);

	// ── Handlers ─────────────────────────────────────────────────────────────
	const handleCancel = useCallback(() => {
		setCardClientSecret(null);
		setSplitCardClientSecret(null);
		setPageState("awaiting_action"); // was: routing to "tip_selection" (ghost state)
	}, []);

	const handleCardPayment = useCallback(async () => {
		if (!orderId) {
			console.error("[Payment] handleCardPayment — no orderId, aborting");
			return;
		}
		setCardIntentLoading(true);
		setCardClientSecret(null);
		try {
			const secret = await StripeStore.getState().getOrderPaymentIntent(
				orderId,
				selectedTip,
			);
			if (!secret) {
				throw new Error("No payment intent returned from server.");
			}
			setCardClientSecret(secret);
			setPageState("collecting_payment");
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Could not start card payment.";
			Alert.alert("Card payment", message);
			setCardClientSecret(null);
		} finally {
			setCardIntentLoading(false);
		}
	}, [orderId, selectedTip]);

	const handlePayLater = useCallback(() => {
		useCartStore.getState().resetOrder();
		router.replace("/menu");
	}, [router]);


	const handleCashPayment = async (amountPaid: number) => {
		setCashPaid(amountPaid);
		PrinterStore.getState().openRegister();
		try {
			const headers = await useSessionStore.getState().getAuthHeaders();
			const chargeAmount = Math.min(amountPaid, remainingSubtotal);
			const res = await fetch(`${API_BASE_URL}/cash-charge`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					orderId,
					amount: chargeAmount,
					sessionId: useCashStore.getState().activeSessionId,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error("Failed to charge cash");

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

			const newTotal = totalCashCollected + chargeAmount;
			setTotalCashCollected(newTotal);
			const stillOwed = totalWithTax - newTotal;

			if (stillOwed > 0) {
				setPageState("partial_cash_pending");
			} else {
				setPageState("cash_payment");
			}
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
		setSplitCardClientSecret(null);
		setSplitLegs(legs);
		setSplitLegIndex(0);
		setSplitCashPaid(null);
		setPageState("split_leg_payment");
	};

	const advanceSplitLeg = () => {
		const next = splitLegIndex + 1;
		console.log(`[Payment] advanceSplitLeg — current=${splitLegIndex} next=${next} total=${splitLegs.length}`);
		setSplitCardClientSecret(null);
		if (next >= splitLegs.length) {
			setPageState("complete");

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

	if (!orderHydrateDone) {
		return (
			<SafeAreaProvider
				className="flex-1 bg-primaryBg justify-center items-center gap-4"
			>
				<ActivityIndicator color="white" size="large" />
				<Text className="text-white text-xl">Loading order…</Text>
			</SafeAreaProvider>
		);
	}

	if (!order) {
		return (
			<SafeAreaProvider className="flex-1 bg-white justify-center items-center px-6">
				<Text className="text-xl text-[rgb(75,75,100)] text-center mb-4">
					We couldn&apos;t load this order. It may be outside the current
					sync range or unavailable.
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
		if (!cardClientSecret) {
			return (
				<SafeAreaProvider
					className="flex-1 bg-primaryBg justify-center items-center gap-4"
					style={{ backgroundColor: "#32323C" }}
				>
					<ActivityIndicator color="white" size="large" />
					<Text className="text-white text-xl">Preparing card payment…</Text>
				</SafeAreaProvider>
			);
		}
		return (
			<PaymentCollection
				key="standard"
				orderId={orderId}
				totalAmount={totalWithTip}
				tipCents={selectedTip}
				clientSecret={cardClientSecret}
				onCancel={handleCancel}
				onComplete={() => {
					setCardClientSecret(null);
					setPageState("complete");
				}}
			/>
		);
	}

	// ── Render: standard cash change screen ───────────────────────────────────

	if (pageState === "cash_payment" && cashPaid !== null) {
		const change = cashPaid - totalWithTax;
		return (
			<KeyboardAvoidingView className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
				<BackButton onPress={() => setPageState("awaiting_action")} />
				<View className="flex-1 justify-center items-center gap-6">
					<Text className="text-white text-2xl opacity-75">Change Due</Text>
					<Text className="text-white font-semibold" style={{ fontSize: 128 }}>
						${(change / 100).toFixed(2)}
					</Text>
					<View className="flex-row gap-8">
						<Pressable
							className="bg-primary rounded-xl px-12 py-4"
							onPress={() => setPageState("complete")}
						>
							<Text className="text-white text-xl font-semibold">Done</Text>
						</Pressable>
					</View>
				</View>
			</KeyboardAvoidingView>
		);
	}

	if (pageState === "partial_cash_pending" && cashPaid !== null) {
		const stillOwed = totalWithTax - cashPaid; // or recompute from live order
		return (
			<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
				<View className="flex-1 justify-center items-center gap-6">
					<Text className="text-white text-2xl opacity-75">Partial Payment Received</Text>
					<Text className="text-white font-semibold" style={{ fontSize: 96 }}>
						${(stillOwed / 100).toFixed(2)}
					</Text>
					<Text className="text-white opacity-60">remaining</Text>
					<PaymentOptionButtons
						handleCashPayment={() => setPageState("choose_cash_amount")}
						handleProceedToPayment={handleCardPayment}
						handleSplitPayment={handleSplitPayment}
						cardIntentLoading={cardIntentLoading}
						onPayLater={handlePayLater}
					/>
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
			if (!splitCardClientSecret) {
				return (
					<SafeAreaProvider
						className="flex-1 bg-primaryBg justify-center items-center gap-4 p-8"
						style={{ backgroundColor: "#32323C" }}
					>
						<SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
						<ActivityIndicator color="white" size="large" />
						<Text className="text-white text-xl">Preparing card payment…</Text>
					</SafeAreaProvider>
				);
			}
			return (
				<PaymentCollection
					key={`split-leg-${splitLegIndex}`}
					orderId={orderId}
					totalAmount={currentLeg.amount}
					clientSecret={splitCardClientSecret}
					onCancel={() => {
						console.log(`[Payment] split card onCancel — leg=${splitLegIndex}, resetting method to null`);
						setSplitCardClientSecret(null);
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
							onPress={async () => {
								if (!orderId) return;
								console.log(`[Payment] split method-chooser — leg=${splitLegIndex} selected CARD amount=${currentLeg.amount}`);
								setSplitCardIntentLoading(true);
								setSplitCardClientSecret(null);
								try {
									const secret =
										await StripeStore.getState().getOrderPaymentIntent(
											orderId,
											0,
											currentLeg.amount,
										);
									if (!secret) {
										throw new Error("No payment intent returned from server.");
									}
									setSplitCardClientSecret(secret);
									setSplitLegs(legs =>
										legs.map((l, i) =>
											i === splitLegIndex ? { ...l, method: "card" } : l,
										),
									);
								} catch (err) {
									const message =
										err instanceof Error
											? err.message
											: "Could not start card payment.";
									Alert.alert("Card payment", message);
									setSplitCardClientSecret(null);
								} finally {
									setSplitCardIntentLoading(false);
								}
							}}
							style={{ elevation: 10 }}
							disabled={splitCardIntentLoading}
						>
							{splitCardIntentLoading ? (
								<ActivityIndicator color="white" size="small" />
							) : (
								<CreditCardSolid color="white" width={28} height={28} />
							)}
							<Text className="text-white text-xl font-semibold">
								{splitCardIntentLoading ? "Preparing…" : "Card"}
							</Text>
						</Pressable>
					</View>
				</View>
			</SafeAreaProvider>
		);
	}

	if (pageState === "complete") {
		return (
			<SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
				<View className="flex-1 justify-center items-center gap-6">
					<Text className="text-white font-semibold" style={{ fontSize: 64 }}>
						✓
					</Text>
					<Text className="text-white text-3xl font-semibold">Payment Complete</Text>
					<Pressable
						className="bg-primary rounded-xl px-12 py-4 mt-4"
						onPress={() => {
							useCartStore.getState().resetOrder();
							router.replace("/menu");
						}}
					>
						<Text className="text-white text-xl font-semibold">New Order</Text>
					</Pressable>
				</View>
			</SafeAreaProvider>
		);
	}

	// ── Render: awaiting_action (default) ─────────────────────────────────────

	return (
		<KeyboardAvoidingView
			className="flex-1 p-8"
			style={{ backgroundColor: "#32323C" }}
		>
			<BackButton onPress={handleCancel} />

			<View className="gap-2 flex-1 justify-end items-center px-2">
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
						cardIntentLoading={cardIntentLoading}
						onPayLater={handlePayLater}
					/>
				)}
				{pageState === "choose_cash_amount" && (
					<CashPaymentButtons total={totalWithTax} onAmountSelected={handleCashPayment} />
				)}
			</View>
		</KeyboardAvoidingView>
	);
}